"""Telegram UI for free, non-redeemable club points. No payment handling."""
import secrets
from time import time

class Menu(str):
    def __new__(cls,text,rows=(),notify=None):
        obj=super().__new__(cls,text)
        obj.keyboard={'inline_keyboard':[[{'text':label,'callback_data':data} for label,data in row] for row in rows]} if rows else None
        obj.notify=notify
        return obj

def main_menu():
    return Menu('🎮 Gaming Club • Admin\nFree virtual points only. Select an action.',[
        [('➕ Add points','/list add 0'),('➖ Less points','/list less 0')],
        [('Balance','/list balance 0'),('Player list','/list balance 0')],
        [('Requests','/requests'),('Create account','/newmember')],
        [('Reset password','/list reset 0'),('Live games','/livegames')],
        [('Daily report','/report'),('Online players','/online')]])

def member_menu(url):
    return Menu('Gaming Club\n'+url+'\nFree virtual points only.',[
        [('Balance','/balance'),('Request points','/requestmenu')],
        [('History','/history'),('Reset password','/resetpassword')],
        [('Play','/play')]])

def status(db,clients,room,u):
    r=room(u)
    return 'Playing' if r and r['phase']=='play' else 'Online' if u in clients else 'Offline'

def player_list(db,clients,room,op,page,query=''):
    assert op in ('add','less','balance','reset')
    names=sorted(u for u in db['users'] if u!='admin' and query.lower() in u.lower())
    page=max(0,min(page,max(0,(len(names)-1)//10)))
    rows=[]
    for u in names[page*10:page*10+10]:
        p=db['users'][u]
        rows.append([(f"{u} • {p['bal']/100:g} pts • {status(db,clients,room,u)}",f'/select {op} {u}')])
    nav=[]
    if page:nav.append(('‹ Previous',f'/page {op} {page-1}'))
    if (page+1)*10<len(names):nav.append(('Next ›',f'/page {op} {page+1}'))
    if nav:rows.append(nav)
    rows.append([('🔎 Search ID','/search '+op),('All players','/list '+op+' 0')])
    rows.append([('‹ Admin menu','/admin')])
    db['tg_admin_flow']={'kind':'list','op':op,'query':query,'expires':time()+900}
    return Menu(f'{op.title()} • {len(names)} players • page {page+1}\n'+('No matching ID' if not names else 'Select a player.'),rows)

def handle(db,clients,room,manage,amount,require,dest,text,url):
    """Returns (destination, text) or None for legacy commands. Caller authenticates admin."""
    flow=db.get('tg_admin_flow',{})
    if flow.get('expires',0)<time():flow={}
    words=text.strip().split()
    if not words:return dest,main_menu()
    cmd,*args=words
    back=[[('Cancel / Admin menu','/admin')]]
    if cmd in ('/admin','/start','/menu'):
        db.pop('tg_admin_flow',None)
        return dest,main_menu()
    if cmd in ('/list','/page'):
        op,page=args;require(op in ('add','less','balance','reset'),'Unknown action')
        q=flow.get('query','') if cmd=='/page' and flow.get('op')==op else ''
        return dest,player_list(db,clients,room,op,int(page),q)
    if cmd=='/search':
        op=args[0];require(op in ('add','less','balance','reset'))
        db['tg_admin_flow']={'kind':'search','op':op,'expires':time()+300}
        return dest,Menu('Type a member ID or part of it.',back)
    if cmd=='/select':
        op,u=args;require(u!='admin' and u in db['users'],'Unknown player')
        p=db['users'][u]
        if op=='balance':return dest,Menu(f"{u}\nBalance: {p['bal']/100:g} points\n{status(db,clients,room,u)}",back)
        require(op in ('add','less','reset'))
        if op=='reset':
            nonce=secrets.token_hex(5)
            db['tg_admin_flow']={'kind':'confirm','op':op,'u':u,'nonce':nonce,'expires':time()+300}
            return dest,Menu('Reset password for '+u+'?',[[('Confirm reset','/confirm '+nonce)],*back])
        db['tg_admin_flow']={'kind':'amount','op':op,'u':u,'expires':time()+300}
        return dest,Menu(f"{u}\nAvailable: {p['bal']/100:g} pts\nType the amount to {op}. Minimum addition 100 points; debit cannot exceed available balance.",back)
    if cmd=='/newmember':
        db['tg_admin_flow']={'kind':'new','expires':time()+300}
        return dest,Menu('Type a new member ID (3–20 lowercase letters, digits or underscores, starting with a letter).',back)
    if cmd=='/confirm':
        require(flow.get('kind')=='confirm' and args==[flow.get('nonce')],'Expired or already processed; restart from /admin')
        u=flow.get('u');op=flow['op']
        if op in ('add','less'):
            n=flow['n'];target,message=manage('adjust',[u,('-' if op=='less' else '')+n])
            result=Menu(f"{u} • {op} {n} pts\n{message}",back,notify=(target,f'Your free points wallet: {message}') if target else None)
        elif op=='new':
            _,message=manage('createUser',u);result=Menu(message,back)
        else:
            _,message=manage('reset',u);result=Menu(message,back)
        db.pop('tg_admin_flow',None)
        return dest,result
    if cmd in ('/add','/less'):
        u,n=args;require(u in db['users'] and u!='admin')
        amount(n,100 if cmd=='/add' else .01)
        nonce=secrets.token_hex(5);op=cmd[1:]
        db['tg_admin_flow']={'kind':'confirm','op':op,'u':u,'n':n,'nonce':nonce,'expires':time()+300}
        return dest,Menu(f'Confirm {op} {n} points for {u}?',[[('Confirm','/confirm '+nonce)],*back])
    if cmd=='/requests':
        pending=[(k,q) for k,q in db['requests'].items() if not q.get('status')]
        rows=[[(f"Allow {q['user']}",'/approve '+k),('Deny','/reject '+k)] for k,q in pending[:12]]
        desc='\n'.join(f"{q['user']} • "+('Join' if 'tg' in q else f"{q['n']/100:g} pts") for k,q in pending[:12])
        return dest,Menu(f'Pending requests: {len(pending)}\n'+desc,rows+back)
    if cmd=='/online':
        return dest,Menu('Online: '+(', '.join(sorted(clients)) or 'None'),back)
    if not cmd.startswith('/'):
        kind=flow.get('kind')
        if kind=='search':return dest,player_list(db,clients,room,flow['op'],0,text.strip()[:40])
        if kind=='amount':
            n=text.strip();amount(n,100 if flow['op']=='add' else .01)
            if flow['op']=='less':require(amount(n,.01)<=db['users'][flow['u']]['bal'],'Insufficient available points')
            nonce=secrets.token_hex(5)
            db['tg_admin_flow']={**flow,'kind':'confirm','n':n,'nonce':nonce,'expires':time()+300}
            return dest,Menu(f"Confirm {flow['op']} {n} points for {flow['u']}?",[[('Confirm','/confirm '+nonce)],*back])
        if kind=='new':
            import re
            u=text.strip();require(re.fullmatch('[a-z][a-z0-9_]{2,19}',u) and u not in db['users'],'Choose a different login')
            nonce=secrets.token_hex(5)
            db['tg_admin_flow']={'kind':'confirm','op':'new','u':u,'nonce':nonce,'expires':time()+300}
            return dest,Menu(f'Create account {u}?',[[('Confirm','/confirm '+nonce)],*back])
    return None
