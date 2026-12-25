"""Single-writer private club service. Run one replica per database."""
import asyncio, os, json, sqlite3, secrets, hashlib, hmac, copy, re, traceback
from collections import defaultdict
from datetime import datetime, timezone, timedelta
from pathlib import Path
from aiohttp import web, ClientSession, WSMsgType
from engine import *
import admin_menu

env=os.getenv
TOKEN=env('BOT_TOKEN','')
ADMIN=env('ADMIN_TELEGRAM_ID','')
URL=env('APP_URL','').rstrip('/')
clients={}
limits=defaultdict(list)
db={}
def password(s,salt=None,temporary=False):
    require(isinstance(s,str) and (8 if temporary else 10)<=len(s)<=128,'Password must have 10–128 characters')
    salt=salt or token_hex(16)
    return salt+':'+hashlib.scrypt(s.encode(),salt=salt.encode(),n=16384,r=8,p=1).hex()

def temporary_password(length=8):
    while True:
        candidate=''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789') for _ in range(length))
        if any(c.isdigit() for c in candidate) and any(c.isalpha() for c in candidate):return candidate

def create(u,p,tg='',temp=True,bal=0):
    require(re.fullmatch('[a-z][a-z0-9_]{2,19}',u) and u not in db['users'],'Choose a different login')
    db['users'][u]=dict(hash=password(p,temporary=temp),tg=tg,temp=temp,bal=0,session='',expiry=0,blocked=False,friends=[],incoming=[])
    if bal:record(db,u,bal,'Demo')

def apply_admin_recovery():
    """Operator-only, one-time reset from private deployment variables."""
    request_id=env('ADMIN_RESET_ID','')
    new_password=env('ADMIN_RESET_PASSWORD','')
    if not request_id or not new_password:
        return False
    require(re.fullmatch(r'[A-Za-z0-9_-]{1,64}',request_id),'Invalid ADMIN_RESET_ID')
    used=db.setdefault('admin_recovery_ids',[])
    if request_id in used:
        return False
    p=db['users']['admin']
    new_hash=password(new_password)
    p.update(hash=new_hash,temp=True,session='',expiry=0)
    used.append(request_id)
    db['audit'].append([int(time()),'Admin password recovery','operator recovery'])
    return True

def setup():
    global con,db,pg
    pg=env('DATABASE_URL')
    if pg:
        import psycopg
        con=psycopg.connect(pg,autocommit=True)
        import time as clock
        for attempt in range(15):
            if con.execute('select pg_try_advisory_lock(719124)').fetchone()[0]:break
            clock.sleep(1)
        else:
            con.close()
            raise ValueError('Already running: ensure one replica and stop old deployment before retrying')
    else:con=sqlite3.connect(env('CLUB_DB','club.db'))
    con.execute('CREATE TABLE IF NOT EXISTS club (id INTEGER PRIMARY KEY, body TEXT NOT NULL)')
    row=con.execute('SELECT body FROM club WHERE id=1').fetchone()
    if row:
        db=json.loads(row[0])
        if db.get('demo'):require(env('DEMO')=='1' and env('HOST','127.0.0.1')=='127.0.0.1','Demo limited to local machine')
        # A process restart interrupted live play. Refund it once, and stop auto-rematches.
        for key,r in list(db['rooms'].items()):
            if r['phase']=='play':cancel(db,r,True)
            if r['game']=='Ludo' and r['mode'] not in MODES:
                del db['rooms'][key]
                continue
            if r['phase'] in ('pick','joker'):r.update(phase='lobby',turn='',jokerCard=None,jokerOptions=[],jokerRank=None)
            r['deadline']=0
        if ADMIN and not db['users']['admin'].get('tg') and not any(p.get('tg')==ADMIN for k,p in db['users'].items() if k!='admin'):
            db['users']['admin']['tg']=ADMIN
        recovered=apply_admin_recovery()
        save()
        if recovered:print('Admin password reset completed; remove recovery variables.',flush=True)
    else:
        demo=env('DEMO')=='1'
        if demo:require(env('HOST','127.0.0.1')=='127.0.0.1' and not pg and not TOKEN)
        db=dict(users={},rooms={},matches=[],ledger=[],commission=0,requests={},maintenance=False,offset=0,demo=demo,audit=[])
        if not demo:require(len(env('ADMIN_PASSWORD',''))>=10,'Initial admin password must have at least 10 characters')
        create('admin','local-only-demo' if demo else env('ADMIN_PASSWORD'),ADMIN,not demo)
        if demo:
            for i in range(1,9):create('player'+str(i),'local-only-demo','',False,10000_00)
        save()

def save():
    marker='%s' if pg else '?'
    con.execute('INSERT INTO club(id,body) VALUES(1,'+marker+') ON CONFLICT(id) DO UPDATE SET body=excluded.body',(json.dumps(db,ensure_ascii=False),))
    con.commit()

def tx(fn,*args):
    global db
    old=copy.deepcopy(db)
    try:
        out=fn(*args)
        if db!=old:save()
        return out
    except Exception:
        db=old;con.rollback();raise

def throttle(key,n=8,seconds=30):
    now=time()
    arr=limits[key]=[t for t in limits[key] if now-t<seconds]
    require(len(arr)<n,'Wait before retrying')
    arr.append(now)

def room(u):
    return next((r for r in db['rooms'].values() if u in r['seats']),None)

def reviews():
    # Signals for manual review only. No account action is taken here.
    counts=defaultdict(int)
    for m in db['matches'][-40:]:
        if len(m['paid'])==2 and len(m['winners'])==1:
            counts[tuple(sorted(m['paid']))+(m['winners'][0],)]+=1
    return [f'{a} / {b} • {w} won {n} head-to-head games' for (a,b,w),n in counts.items() if n>=8]

def snapshot(u):
    p=db['users'][u];r=room(u)
    z=dict(me=u,bal=p['bal'],temp=p['temp'],demo=db['demo'],now=time(),maintenance=db['maintenance'])
    if p['temp']:return z
    z.update(locked=r['paid'].get(u,0) if r and r['phase']=='play' else 0,ice=json.loads(env('ICE_SERVERS','[]')),room=view(r,u) if r else None,online=list(clients),friends=p['friends'],incoming=p['incoming'],
             ledger=[e for e in db['ledger'] if e['u']==u][-40:],
             requests={k:q for k,q in db['requests'].items() if q['user']==u and not q.get('status')},
             history=[m for m in db['matches'] if u in m['paid']][-20:])
    visible=set([u]+(r['seats']+r['players'] if r else []))
    z['avatars']={x:db['users'][x]['avatar'] for x in visible if 'avatar' in db['users'][x]}
    z['leaders']=[]
    for days in (1,7,30,999999):
        counts=defaultdict(int)
        for m in db['matches']:
            if m['at']>time()-days*86400:
                for w in m['winners']:counts[w]+=1
        z['leaders'].append(sorted(counts.items(),key=lambda x:-x[1])[:30])
    if r:
        z['room']['balances']={x:db['users'][x]['bal'] for x in r['seats']}
    if u=='admin':
        tips=[e for e in db['ledger'] if e['why']=='Dealer tip received']
        donors={e['ref']:e['u'] for e in db['ledger'] if e['why']=='Dealer tip'}
        z['admin']=dict(playerStatus={k:('Playing' if room(k) and room(k)['phase']=='play' else 'Online' if k in clients else 'Offline') for k in db['users']},totalPoints=sum(p['bal'] for p in db['users'].values()),gamesToday=sum(m['at']>time()-86400 for m in db['matches']),commissionByGame={g:sum(m['admin'] for m in db['matches'] if m.get('game')==g) for g in ('Ludo','Teen Patti')},dealerTips=sum(e['delta'] for e in tips),tipHistory=[dict(u=donors.get(e['ref'],'Member'),n=e['delta'],at=e['at'],ref=e['ref']) for e in tips[-50:]],reviews=reviews(),users={k:[v['bal'],v['blocked']] for k,v in db['users'].items()},commission=db['commission'],
             rooms=[[j['id'],j['game'],j['phase'],len(j['seats'])] for j in db['rooms'].values()],
             requests={k:q for k,q in db['requests'].items() if not q.get('status')},report=report(),audit=db['audit'][-20:])
    return z

def approval_message(text,key):
    return admin_menu.Menu(text,[[('ALLOW','/approve '+key),('DENY','/reject '+key)]])

def request_points(u,n):
    require(n>=10000,'Minimum 100 points')
    require(not any(q['user']==u and not q.get('status') for q in db['requests'].values()),'Request already pending')
    k=token_hex(5)
    db['requests'][k]=dict(user=u,n=n)
    return k

def approve(k,reject=False,edit=None):
    q=db['requests'][k]
    require(not q.get('status'),'Already processed')
    q['status']='Rejected' if reject else 'Approved'
    u=q['user']
    if 'tg' in q:
        if reject:return q['tg'],'Registration declined'
        temp=temporary_password()
        create(u,temp,q['tg'])
        return q['tg'],credentials(u,temp)
    if not reject:
        n=q['n'] if edit is None else amount(edit,100)
        record(db,u,n,'Free points',k)
    return db['users'][u]['tg'],q['status']+' • Balance '+str(db['users'][u]['bal']/100)

def credentials(u,p):return f'Gaming Club\n{URL}\nLogin {u}\nTemporary password {p}\nChange on first login.'
def reset(u):
    temp=temporary_password(12 if u=='admin' else 8)
    p=db['users'][u]
    p.update(session='',expiry=0,temp=True,hash=password(temp,temporary=True))
    return credentials(u,temp)

def manage(a,v):
    db['audit'].append([int(time()),a,str(v)[:100]])
    if a=='forceLogout':
        require(v!='admin' and v in db['users'],'Choose member')
        db['users'][v].update(session='',expiry=0)
        return '', 'Member logged out'
    if a in ('approve','reject'):return approve(v[0],a=='reject',v[1])
    if a=='pause':db['maintenance']=not db['maintenance']
    elif a=='createUser':
        temp=temporary_password();create(v,temp);return '',credentials(v,temp)
    elif a=='reset':return '',reset(v)
    elif a=='block':
        require(v!='admin' and not room(v),'Player must leave first')
        p=db['users'][v];p.update(blocked=not p['blocked'],session='')
    elif a=='refund':
        r=db['rooms'][v];require(r['phase']=='play');cancel(db,r,True)
    elif a=='adjust':
        u,n=v;require(u in db['users'],'Unknown player')
        delta=-amount(str(n)[1:],0.01) if str(n).startswith('-') else amount(n,100)
        record(db,u,delta,'Admin adjustment')
        return db['users'][u]['tg'],'Balance '+str(db['users'][u]['bal']/100)
    elif a=='reverse':
        e=next(x for x in db['ledger'] if x['id']==v)
        require(e['why'] in ('Free points','Admin adjustment') and not any(x['ref']==v for x in db['ledger']))
        record(db,e['u'],-e['delta'],'Reversal',v)
    else:require(False)

def action(u,d):
    p=db['users'][u];a=d['a'];v=d.get('v');r=room(u)
    if a=='password':
        p.update(hash=password(v),temp=False)
        return
    require(not p['temp'])
    if a=='avatar':
        require(type(v) is int and 0<=v<9)
        p['avatar']=v
        return
    if a=='logout':p.update(session='',expiry=0);return
    if a=='admin':
        require(u=='admin')
        return manage(*v)
    if a=='request':
        k=request_points(u,amount(v,100))
        return ADMIN,approval_message(f'{u} • {v} free points',k)
    if a=='friend':
        require(v!=u and v in db['users'])
        q=db['users'][v]
        if v in p['incoming']:
            p['incoming'].remove(v);p['friends'].append(v);q['friends'].append(u)
        elif u not in q['incoming'] and v not in p['friends']:q['incoming'].append(u)
        return
    if a=='invite':
        require(r and v in p['friends'])
        return db['users'][v]['tg'],f'{u} invited you to room {r["id"]} • {URL}/?join={r["id"]}'
    if a in ('create','join','start'):require(not db['maintenance'],'Maintenance')
    if a in ('create','join'):
        require(not r,'Already seated')
        throttle('rooms'+u,20,60)
        if a=='create':
            code=token_hex(4).upper()
            game,mode,n,fee=v
            fee=amount(fee,20 if game!='Ludo' else 50)
            require(code not in db['rooms'] and p['bal']>=fee,'Check balance')
            db['rooms'][code]=newroom(code,u,game,mode,int(n),fee)
        else:
            r=db['rooms'][v.upper()]
            require(d.get('fee')==r['fee'],'Check updated entry amount')
            require(not (r['phase']=='play' and u in r['players']))
            room_action(db,r,u,a)
    else:
        require(r and r['id']==d.get('id'),'Room changed')
        if a not in ('chat','leave','ready','yes','no','sit'):require(d.get('rev')==r['rev'],'Table updated, retry')
        room_action(db,r,u,a,v)
        if a!='chat':r['rev']+=1
        if not r['seats']:db['rooms'].pop(r['id'])

def advance():
    for r in list(db['rooms'].values()):
        if db['maintenance'] and r['phase']=='result':continue
        old=copy.deepcopy(r)
        tick(db,r,set(clients),time())
        if old!=r:r['rev']+=1
        if not r['seats']:db['rooms'].pop(r['id'],None)

async def broadcast():
    for u,(ws,sid) in list(clients.items()):
        try:
            if not valid(u,sid):await ws.close(code=4001)
            else:await ws.send_json(snapshot(u))
        except ConnectionError:pass

def valid(u,sid):
    p=db['users'].get(u)
    return p and not p['blocked'] and sid and p['session']==hashlib.sha256(sid.encode()).hexdigest() and p['expiry']>time()

def origin(req):
    if req.headers.get('Origin')!=(URL or 'http://'+req.host):raise web.HTTPForbidden()

async def login(req):
    origin(req)
    try:
        d=await req.json();u=d['u'].strip().lower()
        throttle('login'+str(req.remote)+u)
        p=db['users'][u]
        require(not p['blocked'] and hmac.compare_digest(p['hash'],password(d['p'],p['hash'].split(':')[0],temporary=p['temp'])))
        sid=token_hex(32)
        tx(p.update,session_dict(sid))
        out=web.json_response({'ok':True})
        out.set_cookie('club',u+'.'+sid,httponly=True,samesite='Strict',secure=URL.startswith('https'),max_age=604800)
        return out
    except Exception:raise web.HTTPUnauthorized()
def session_dict(sid):return dict(session=hashlib.sha256(sid.encode()).hexdigest(),expiry=time()+604800)

async def session_status(req):
    u,_,sid=req.cookies.get('club','').partition('.')
    return web.json_response({'ok':bool(valid(u,sid))},status=200 if valid(u,sid) else 401,
                             headers={'Cache-Control':'no-store'})

async def logout(req):
    origin(req)
    u,_,sid=req.cookies.get('club','').partition('.')
    if valid(u,sid):
        tx(lambda:db['users'][u].update(session='',expiry=0))
        await broadcast()
    response=web.json_response({'ok':True},headers={'Cache-Control':'no-store'})
    response.del_cookie('club',path='/')
    return response


async def socket(req):
    origin(req)
    u,_,sid=req.cookies.get('club','').partition('.')
    if not valid(u,sid):raise web.HTTPUnauthorized()
    ws=web.WebSocketResponse(heartbeat=15,max_msg_size=32768)
    await ws.prepare(req)
    prev=clients.get(u);clients[u]=(ws,sid)
    if prev:await prev[0].close(code=4001)
    await broadcast()
    try:
        async for msg in ws:
            if msg.type!=WSMsgType.TEXT or not valid(u,sid) or clients.get(u)!=(ws,sid):break
            try:
                d=msg.json()
                if d['a']=='preview':
                    throttle('preview'+u,10,60)
                    q=db['rooms'][d['v'].upper()]
                    await ws.send_json({'preview':[q['id'],q['game'],q['mode'],q['fee'],q['n']]})
                    continue
                if d['a']=='signal':
                    target,data=d['v'];r=room(u)
                    require(r and target in r['seats'] and target in clients)
                    if data.get('team'):require(r['mode']=='Team Up' and mate(r,u)==target)
                    await clients[target][0].send_json({'signal':[u,data]})
                    continue
                throttle('ws'+u,30,5)
                reply=tx(action,u,d)
                if reply:
                    dest,body=reply
                    if dest and TOKEN:asyncio.create_task(send(dest,body))
                    elif u=='admin':await ws.send_json({'notice':body})
                await broadcast()
            except (ValueError,KeyError,TypeError,IndexError,ArithmeticError,AttributeError,StopIteration) as e:
                await ws.send_json({'error':str(e) if isinstance(e,ValueError) else 'Check input or room code'})
    finally:
        if clients.get(u)==(ws,sid):clients.pop(u);await broadcast()
    return ws

def report(days=1):
    m=[x for x in db['matches'] if x['at']>time()-days*86400]
    t=sum(e['delta'] for e in db['ledger'] if e['why']=='Dealer tip received' and e['at']>time()-days*86400)
    return f'{days}d • {len(m)} games • {sum(x["admin"] for x in m)/100:g} club pts • {t/100:g} tip pts • {len(clients)} online'

async def telegram(method,**data):
    async with http.post('https://api.telegram.org/bot'+TOKEN+'/'+method,json=data) as res:
        d=await res.json()
        if not d.get('ok'):raise ValueError('Telegram error')
        return d['result']

async def send(dest,text):
    if TOKEN and dest:
        try:
            opts={}
            if getattr(text,'keyboard',None):opts['reply_markup']=text.keyboard
            await telegram('sendMessage',chat_id=dest,text=text[:4000],**opts)
        except Exception:print('Telegram delivery failed. Use reset if needed.')

def bot(dest,text):
    words=text.strip().split()
    if not words:return dest,'Use /start'
    cmd,*args=words
    if cmd=='/whoami':return dest,'Your private Telegram chat ID: '+dest
    if not ADMIN:return dest,'Bot setup pending. Owner: use /whoami and configure ADMIN_TELEGRAM_ID.'
    u=next((u for u,p in db['users'].items() if p['tg']==dest),None)
    if dest==ADMIN:
        handled=admin_menu.handle(db,clients,room,manage,amount,require,dest,text,URL)
        if handled:return handled
        if cmd in ('/approve','/reject'):return manage(cmd[1:],[args[0],args[1] if len(args)>1 else None])
        if cmd=='/requests':return dest,str({k:q for k,q in db['requests'].items() if not q.get('status')})
        if cmd=='/broadcast':
            require(args)
            for item in db['users'].values():
                if item['tg'] and not item['blocked']:asyncio.create_task(send(item['tg'],' '.join(args)))
            return dest,'Broadcast queued'
        if cmd in ('/block','/unblock'):
            name=args[0]
            if db['users'][name]['blocked']!=(cmd=='/block'):manage('block',name)
            return dest,'Updated'
        if cmd in ('/addpoints','/removepoints'):
            require(not args[1].startswith('-'))
            manage('adjust',[args[0],('-' if cmd=='/removepoints' else '')+args[1]])
            return dest,'Updated'
        if cmd=='/balance' and args:
            u=args[0];require(u in db['users'],'Unknown player')
            return dest,f'{u}: {db["users"][u]["bal"]/100:g} free points'
        if cmd=='/users':return dest,', '.join(db['users'])
        if cmd=='/livegames':return dest,str(list(db['rooms']))
        if cmd in ('/admin','/report','/health'):return dest,report()+'\n'+report(7)+'\n'+report(30)+'\n'+URL
        if cmd=='/resetpassword' and args:return dest,manage('reset',args[0])[1]
    if cmd=='/rules':return dest,'Free play only. Ludo starts at 50. Teen Patti starts at 20, three blinds, seen twice boot, no raise, cap 250x. '+URL
    if u=='admin' and dest!=ADMIN:return dest,'Admin access is limited to the configured owner.'
    if cmd=='/start' and not u:
        name='p'+dest
        require(not any(q.get('tg')==dest and not q.get('status') for q in db['requests'].values()))
        k=token_hex(5)
        db['requests'][k]={'user':name,'tg':dest}
        return ADMIN,approval_message(f'Registration {name}',k)
    require(u and not db['users'][u]['blocked'],'Send /start')
    if cmd=='/requestmenu':return dest,admin_menu.Menu('Request free points (minimum 100)',[[('100 points','/points 100'),('500 points','/points 500')],[('1000 points','/points 1000')]])
    if cmd=='/balance':return dest,f'Balance: {db["users"][u]["bal"]/100:g} free points'
    if cmd=='/play':return dest,URL
    if cmd=='/points':
        k=request_points(u,amount(args[0],100))
        return ADMIN,approval_message(f'{u} requests {args[0]} free pts',k)
    if cmd=='/history':return dest,str(snapshot(u).get('ledger',[])[-5:])
    if cmd=='/resetpassword':return dest,reset(u)
    if cmd=='/support':return ADMIN,u+' • '+' '.join(args)
    if cmd=='/invite' and room(u):return dest,URL+' Room '+room(u)['id']
    return dest,admin_menu.member_menu(URL)

async def poll():
    while True:
        try:
            for ev in await telegram('getUpdates',offset=db['offset'],timeout=20):
                db['offset']=ev['update_id']+1
                cb=ev.get('callback_query',{})
                msg=ev.get('message',cb.get('message',{}))
                if msg.get('chat',{}).get('type')!='private':continue
                sender=str(msg['chat']['id'])
                if cb and str(cb.get('from',{}).get('id'))!=sender:continue
                try:
                    if cb:await telegram('answerCallbackQuery',callback_query_id=cb['id'])
                    throttle('tg'+sender,20,60)
                    dest,body=tx(bot,sender,cb.get('data',msg.get('text','')))
                    await send(dest,body)
                    if getattr(body,'notify',None):await send(*body.notify)
                    if sender!=dest:await send(sender,'Processed • '+body.splitlines()[0] if sender==ADMIN else 'Sent for review')
                    await broadcast()
                except Exception:await send(sender,'Check command, account or pending request')
                save()
        except Exception:
            print('Telegram unavailable');await asyncio.sleep(10)

async def worker():
    while True:
        await asyncio.sleep(1)
        try:
            before=[r['rev'] for r in db['rooms'].values()]
            if before:tx(advance)
            if before!=[r['rev'] for r in db['rooms'].values()]:await broadcast()
            now=datetime.now(timezone(timedelta(hours=5,minutes=30)))
            if now.hour==23 and db.get('daily')!=str(now.date()):
                db['daily']=str(now.date());save()
                await send(ADMIN,report()+'\n'+'\n'.join(reviews()))
                if env('BACKUP_DIR'):
                    folder=Path(env('BACKUP_DIR'));folder.mkdir(exist_ok=True,parents=True)
                    (folder/(db['daily']+'.json')).write_text(json.dumps(db))
        except Exception:
            traceback.print_exc()
            if time()-getattr(worker,'last',0)>300:
                worker.last=time()
                await send(ADMIN,'Club worker error. Check server logs.')

async def lifecycle(app):
    global http
    if env('HOST','127.0.0.1')!='127.0.0.1':
        require(URL.startswith('https://'),'Set APP_URL to exact HTTPS origin')
    setup()
    async with ClientSession() as http:
        tasks=[asyncio.create_task(worker())]
        if TOKEN:tasks.append(asyncio.create_task(poll()))
        yield
        for task in tasks:task.cancel()
        await asyncio.gather(*tasks,return_exceptions=True)
        con.close()

async def static(req):
    f=Path('web')/(req.match_info.get('asset') or 'index.html')
    if not f.is_file() or f.parent!=Path('web'):raise web.HTTPNotFound()
    return web.FileResponse(f,headers={'Cache-Control':'no-cache','X-Frame-Options':'DENY'})
async def health(req):return web.Response(text='ok')
app=web.Application(client_max_size=32768)
app.cleanup_ctx.append(lifecycle)
app.add_routes([web.post('/login',login),web.post('/logout',logout),web.get('/session',session_status),web.get('/ws',socket),web.get('/health',health),web.get('/{asset:[a-zA-Z0-9.-]*}',static)])
if __name__=='__main__':web.run_app(app,host=env('HOST','127.0.0.1'),port=int(env('PORT',8080)))
