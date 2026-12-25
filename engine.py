"""Authoritative game logic. All monetary-looking numbers are centipoints of free play credit."""
from secrets import randbelow, SystemRandom, token_hex
from time import time
from itertools import combinations
from functools import lru_cache
from decimal import Decimal
from hashlib import sha256

def digest(value):
    return sha256(value.encode()).hexdigest()

def next_dice(r):
    seed=token_hex(32)
    r.update(secret=seed,commit=digest(seed))

def verify_roll(seed,faces):
    # Reject the small surplus at the top of the byte range to avoid modulo bias.
    counter=0
    while True:
        raw=sha256((seed+':'+str(counter)).encode()).digest()
        for byte in raw:
            if byte<256-256%faces:return byte%faces+1
        counter+=1


rng = SystemRandom()
MODES = ['Classic','Team Up']
VARIANTS = ['Classic','Muflis','AK47','Low Joker','High Joker','2 Card','Choice Joker']
RANKS='23456789TJQKA'
DECK = [r+s for r in RANKS for s in '♠♥♦♣']
SAFE = {0,8,13,21,26,34,39,47}
def require(ok, why='Invalid action'):
    if not ok: raise ValueError(why)

def amount(v, minimum=1):
    x = Decimal(str(v))
    require(x.is_finite() and minimum<=x<=10**9 and x*100==int(x*100),'Check points (up to 2 decimals)')
    return int(x*100)

def value(c): return '23456789TJQKA'.index(c[0])+2

def rank(hand):
    a,b,c = sorted(map(value,hand),reverse=True)
    if a==c: return (6,a)
    suited = len({x[-1] for x in hand})==1
    seq = 13.5 if (a,b,c)==(14,3,2) else a if a==b+1==c+2 else 0
    if seq: return (5 if suited else 4,seq)
    if suited: return (3,a,b,c)
    if a==b or b==c: return (2,b,c if a==b else a)
    return (1,a,b,c)

CATEGORY={1:'High Card',2:'Pair',3:'Colour',4:'Sequence',5:'Pure Sequence',6:'Trail'}

def wild_indices(cards,mode,joker=None):
    ranks=[value(c) for c in cards]
    wild={'AK47':{14,13,4,7},'Low Joker':{min(ranks)},'High Joker':{max(ranks)},
          'Choice Joker':{RANKS.index(joker)+2} if isinstance(joker,str) and joker in RANKS and len(joker)==1 else set()}.get(mode,set())
    return [i for i,n in enumerate(ranks) if n in wild]+([2] if mode=='2 Card' else [])

@lru_cache(16384)
def best_completion(fixed):
    # Return an actual maximizing legal hand, not just a ranking. Virtual
    # wilds cannot duplicate an exact fixed card, but can match its rank.
    if len(fixed)==3:return fixed
    if len(fixed)<=1:
        r=fixed[0][0] if fixed else 'A'
        return fixed+tuple(c for c in DECK if c[0]==r and c not in fixed)[:3-len(fixed)]
    return fixed+(max((c for c in DECK if c not in fixed),key=lambda c:rank(fixed+(c,))),)

@lru_cache(8192)
def best(fixed):
    return rank(best_completion(fixed))

def hand_evaluation(cards,mode,joker=None):
    original=list(cards)+(['★'] if mode=='2 Card' else [])
    wild=wild_indices(cards,mode,joker)
    fixed=tuple(c for i,c in enumerate(original) if i not in wild)
    fill=iter(best_completion(fixed)[len(fixed):])
    resolved=[next(fill) if i in wild else c for i,c in enumerate(original)]
    strength=rank(resolved)
    comparison=tuple(-x for x in strength) if mode=='Muflis' else strength
    return dict(original=original,resolved=resolved,wild=wild,category=CATEGORY[strength[0]],
                strength=list(strength),score=list(comparison))

def score(cards,mode,joker=None):
    return tuple(hand_evaluation(cards,mode,joker)['score'])

def choice_options(card):
    i=RANKS.index(card[0])
    return [RANKS[(i-1)%13],RANKS[i],RANKS[(i+1)%13]]

def record(db,u,delta,why,ref=''):
    p=db['users'][u]
    require(p['bal']+delta>=0,'Insufficient points')
    p['bal']+=delta
    db['ledger'].append(dict(id=token_hex(8),at=int(time()),u=u,delta=delta,balance=p['bal'],why=why,ref=ref))

def newroom(code,u,game,mode,n,fee):
    require(game in ('Ludo','Teen Patti'))
    if game=='Ludo': require(mode in MODES and n in ([4] if mode=='Team Up' else [2,3,4]) and fee>=5000)
    else: require(2<=n<=8 and fee>=2000)
    return dict(id=code,host=u,seats=[u],players=[],n=n,game=game,mode=mode if game=='Ludo' else 'Classic',
        fee=fee,phase='lobby',pot=0,paid={},ready=[],sit=[],exit=[],turn='',deadline=0,round=0,log=[],dealer='',offer=None,
        vote=None,chat=[],result={},rev=0)

def log(r,s):
    r['log']=(r['log']+[s])[-8:]

def clockwise(r,u,step=1):
    p=r['players']; i=p.index(u)
    return [p[(i+j*step)%len(p)] for j in range(1,len(p))]

def charge(db,r,u,n):
    require(n>0)
    record(db,u,-n,'Play',r['id'])
    r['pot']+=n
    r['paid'][u]=r['paid'].get(u,0)+n

def split(n,players):
    q,m=divmod(n,len(players))
    plus=rng.sample(players,m)
    return {u:q+int(u in plus) for u in players}

def settle(db,r,awards,winners,reason):
    require(r['phase']=='play')
    fee=r['pot']-sum(awards.values())
    require(fee>=0 and min(awards.values(),default=0)>=0)
    for u,n in awards.items():
        if n: record(db,u,n,reason,r['id'])
    db['commission']+=fee
    res=dict(at=int(time()),game=r['game'],mode=r['mode'],room=r['id'],round=r['round'],reason=reason,
             winners=winners,paid=r['paid'],awards=awards,admin=fee,pot=r['pot'])
    if r['game']=='Teen Patti':
        res.update(reveal=r.get('reveal',{}),evaluation=r.get('evaluation',{}),
                   comparison=r.get('comparison',{}),jokerRank=r.get('jokerRank'))
    db['matches'].append(res)
    r.update(phase='result',result=res,deadline=time()+20 if r['game']!='Ludo' else 0,turn='',offer=None,ready=[])
    log(r,reason+' • '+', '.join(winners))

def cancel(db,r,server=False):
    r.update(reveal={},evaluation={},comparison={})
    settle(db,r,{u:n if server else n*95//100 for u,n in r['paid'].items()},[],'Server refund' if server else 'Disconnected')

def bigcard(r):
    contenders=r['players'][:]
    while True:
        d=dict(zip(contenders,rng.sample(DECK,len(contenders))))
        log(r,'Big card • '+' '.join(u+' '+v for u,v in d.items()))
        top=max(map(value,d.values()))
        contenders=[u for u,c in d.items() if value(c)==top]
        if len(contenders)==1: return contenders[0]

def begin(db,r):
    require(r['phase'] in ('lobby','result'))
    l=r['game']=='Ludo'
    p=[u for u in r['seats'] if u not in r['sit'] and db['users'][u]['bal']>=r['fee'] and not db['users'][u].get('blocked')]
    require(len(p)==r['n'] if l else len(p)>=2,'Waiting for eligible players')
    r.update(players=p,exit=[],log=[],pot=0,paid={},result={},round=r['round']+1,offer=None,vote=None,grace=[],away={},reveal={},ready=[],miss={},auto={},evaluation={},comparison={},jokerRank=None,jokerCard=None,jokerOptions=[],tipEvent=None)
    if not l:
        if r['dealer'] not in p: r['dealer']=bigcard(r)
        r.update(phase='pick',turn=r['dealer'],deadline=time()+15)
        return
    for u in p: charge(db,r,u,r['fee'])
    r.update(phase='play',turn=rng.choice(p),deadline=time()+15,dice=0,last=0,finished=[],six=0,
        pieces={u:[-1]*4 for u in p},colors=dict(zip(p,[0,2] if len(p)==2 else range(len(p)))))
    next_dice(r)
    r['proof']=[]
    r['seatDice']={}
    r['rolledBy']=''


def deal(db,r,mode):
    require(r['phase']=='pick' and mode in VARIANTS)
    if mode=='Choice Joker':
        card=rng.choice(DECK)
        r.update(mode=mode,phase='joker',jokerCard=card,jokerOptions=choice_options(card),jokerRank=None,
                 turn=clockwise(r,r['dealer'])[0],deadline=time()+15)
        log(r,'Choice Joker • '+card+' • '+r['turn']+' chooses')
        return
    complete_deal(db,r,mode)

def select_joker(db,r,u,chosen):
    require(r['phase']=='joker' and u==r['turn'] and chosen in r['jokerOptions'],'Choose one of the three joker ranks')
    r['jokerRank']=chosen
    complete_deal(db,r,'Choice Joker')

def complete_deal(db,r,mode):
    d=DECK[:];rng.shuffle(d)
    p=r['players']
    for u in p:charge(db,r,u,r['fee'])
    r.update(mode=mode,phase='play',turn=clockwise(r,r['dealer'])[0],deadline=time()+20,
        cards={u:[d.pop() for _ in range(2 if mode=='2 Card' else 3)] for u in p},
        offered=False,active=p[:],seen=[],blind={u:0 for u in p})
    r['salts']={u:token_hex(24) for u in p}
    r['commitments']={u:digest(r['salts'][u]+','.join(r['cards'][u])) for u in p}
    log(r,mode+' • '+r['dealer']+' deals')
    checkfunds(db,r)

def showdown(db,r,kind,caller=None):
    p=r['active']
    scores={u:score(r['cards'][u],r['mode'],r.get('jokerRank')) for u in p}
    win=[u for u in p if scores[u]==max(scores.values())]
    tied=len(win)>1
    if tied and kind=='Show': win.remove(caller)
    if len(win)==1:r['dealer']=win[0]
    # Side-show comparisons never publish cards while a hand is running.
    # At a completed hand, publish every dealt hand, including packed players,
    # except the sole survivor when other players packed.
    hidden=set(win) if kind=='Last standing' else set()
    r['reveal']={u:hand for u,hand in r['cards'].items() if u not in hidden}
    r['evaluation']={u:hand_evaluation(hand,r['mode'],r.get('jokerRank')) for u,hand in r['reveal'].items()}
    others=[u for u in p if u not in win]
    r['comparison']={'type':'last' if kind=='Last standing' else 'requester_tie' if tied and kind=='Show' else 'tie' if tied else 'ranking',
                     'runner':max(others,key=lambda x:scores[x]) if others else None,'eligible':list(p)}
    fee=r['pot']*(10 if kind=='All in' else 5)//100
    settle(db,r,split(r['pot']-fee,win),win,kind)

def side(r):
    if len(r['active'])<3 or r['turn'] not in r['seen']:return
    v=next(x for x in clockwise(r,r['turn'],-1) if x in r['active'])
    if v in r['seen']:return v

def due(r,u):
    return min(r['fee']*(2 if u in r['seen'] else 1),250*r['fee']-r['pot'])

def checkfunds(db,r):
    while len(r['active'])>1:
        u=r['turn']
        # This also applies when another player was automatically packed.
        if r['blind'][u]>=3 and u not in r['seen']:r['seen'].append(u)
        if db['users'][u]['bal']>=due(r,u): return
        log(r,u+' • Auto pack')
        r['active'].remove(u)
        r['turn']=next(x for x in clockwise(r,u) if x in r['active'])
    showdown(db,r,'Last standing')

def cards_action(db,r,u,a,v=None):
    p=r['active'];t=r['turn'];cap=r['fee']*250
    require(u in p)
    if a=='pack':
        p.remove(u);r['offer']=None;log(r,u+' • Pack')
        if len(p)==1:return showdown(db,r,'Last standing')
        if u!=t:return
    elif r['offer']:
        o=r['offer'];require(u!=t and a in ('accept','reject'))
        r['offer']=None
        if a=='reject':
            r['deadline']=time()+20;log(r,'All in declined');return
        for x in p:charge(db,r,x,o['each'])
        return showdown(db,r,'All in')
    elif a=='see':
        require(u not in r['seen'])
        r['seen'].append(u)
        if t==u:checkfunds(db,r)
        return
    else:
        require(t==u and a in ('all','call','show','side'))
        if a=='all':
            n=amount(v)
            require(len(p)==2 and 2*n+r['pot']<=cap and all(db['users'][x]['bal']>=n for x in p),'Check cap and both balances')
            require(not r.get('offered',False),'Already requested this turn')
            r.update(offer={'by':u,'each':n},offered=True,deadline=time()+20)
            return
        target=side(r)
        if a=='side':require(target)
        if a=='show':require(len(p)==2)
        n=due(r,u)
        charge(db,r,u,n)
        log(r,f'{u} • {a} {n/100:g}')
        if r['pot']==cap:return showdown(db,r,'Auto show')
        if a=='show':return showdown(db,r,'Show',u)
        if a=='side':
            loser=u if score(r['cards'][u],r['mode'],r.get('jokerRank'))<=score(r['cards'][target],r['mode'],r.get('jokerRank')) else target
            p.remove(loser);log(r,'Side show • '+(target if loser==u else u)+' wins • '+loser+' packs')
        if u not in r['seen']:r['blind'][u]+=1
    r.update(turn=next(x for x in clockwise(r,t) if x in p),deadline=time()+20,offered=False)
    checkfunds(db,r)

# Ludo. Positions -1 yard, 0..50 track, 51..56 home lane.
def mate(r,u):
    if r['mode']=='Team Up': return clockwise(r,u)[1]

def owner(r):
    u=r['turn']
    return mate(r,u) if mate(r,u) and min(r['pieces'][u])==56 else u

def controller(r):
    t=r['turn']
    return mate(r,t) if t in r['exit'] else t

def square(r,u,k):return (r['colors'][u]*13+k)%52

def legal(r):
    u=owner(r);d=r['dice']
    if not d:return []
    walls=set()
    for v,pieces in r['pieces'].items():
        if v not in (u,mate(r,u)):
            walls.update(square(r,v,k) for k in pieces if 0<=k<=50 and pieces.count(k)>=2 and square(r,v,k) not in SAFE)
    return [i for i,k in enumerate(r['pieces'][u]) if (k==-1 and d==6) or
            (k>=0 and k+d<=56 and all(square(r,u,j) not in walls for j in range(k+1,min(k+d,50)+1)))]

def lfinish(db,r):
    p=r['players'];f=r['finished'];ex=r['exit'];pool=r['pot']
    if r['mode']=='Team Up':
        for team in [p[::2],p[1::2]]:
            others=[u for u in p if u not in team]
            if all(u in ex for u in others) or all(min(r['pieces'][u])==56 for u in team):
                settle(db,r,split(pool*(90 if ex else 95)//100,team),team,'Team victory')
                return True
    else:
        left=[u for u in p if u not in ex+f]
        if len(left)<=1:
            order=f+left
            pct={2:[950,0],3:[600,350,0],4:[550,275,125,0]}[len(p)]
            settle(db,r,{u:pool*n//1000 for u,n in zip(order,pct)},order[:1],'Finish')
            return True
    return False

def next_ludo(r,bonus=False):
    u=r['turn']
    if not bonus or u in r['finished']:
        r['turn']=next(x for x in clockwise(r,u) if r['mode']=='Team Up' or x not in r['exit']+r['finished'])
        r['six']=0
    r.update(dice=0,deadline=time()+15)

def roll(r):
    require(not r['dice'])
    faces=5 if r['six']>=2 else 6
    d=verify_roll(r['secret'],faces)
    r['rolledBy']=controller(r)
    r.setdefault('seatDice',{})[r['rolledBy']]=d
    r['proof'].append([r['turn'],faces,d,r['commit'],r['secret']])
    next_dice(r)
    r.update(dice=d,last=d,six=r['six']+1 if d==6 else 0)
    log(r,r['turn']+' • '+str(d))
    if r['six']==3:
        log(r,'Three sixes • turn skipped')
        next_ludo(r)
    elif not legal(r):next_ludo(r,d==6)

def player_roll(db,r):
    roll(r)
    if not r['dice']:return
    options=legal(r)
    # Releasing any of several unused pawns from the yard has the same outcome.
    if len(options)==1 or all(r['pieces'][owner(r)][i]==-1 for i in options):
        move(db,r,options[0])

def move(db,r,i):
    require(i in legal(r))
    u=owner(r);arr=r['pieces'][u];d=r['dice']
    k=arr[i]=0 if arr[i]==-1 else arr[i]+d
    hit=False
    if k<=50 and square(r,u,k) not in SAFE:
        for x,a in r['pieces'].items():
            if x in (u,mate(r,u)):continue
            for j,t in enumerate(a):
                if 0<=t<=50 and square(r,x,t)==square(r,u,k):
                    a[j]=-1;hit=True
    if r['mode']!='Team Up' and min(arr)==56:
        r['finished'].append(u)
    if hit:log(r,u+' • Capture')
    if k==56:log(r,u+' • Home')
    r['dice']=0
    if not lfinish(db,r):next_ludo(r,d==6 or hit or k==56)

def leaveplay(db,r,u):
    if r['game']!='Ludo':
        if u in r['active']:cards_action(db,r,u,'pack')
        return
    if u in r['exit']+r['finished']:return
    r['exit'].append(u)
    if not mate(r,u):r['pieces'][u]=[-1]*len(r['pieces'][u])
    if not lfinish(db,r) and r['turn']==u:
        if mate(r,u):r['deadline']=time()+15
        else:next_ludo(r)

def dealer_tip(db,r,u,v):
    require(r['game']=='Teen Patti' and r['phase'] in ('lobby','result') and u in r['seats'] and u!='admin','Tips are available between hands')
    n=amount(v,1)
    ref=token_hex(12)
    require('admin' in db['users'] and db['users'][u]['bal']>=n,'Insufficient free points')
    record(db,u,-n,'Dealer tip',ref)
    record(db,'admin',n,'Dealer tip received',ref)
    r['tipEvent']={'by':u,'n':n,'id':ref}

def room_action(db,r,u,a,v=None):
    l=r['game']=='Ludo';s=r['seats'];phase=r['phase']
    if a=='join':
        require(len(s)<r['n'] and u not in s and (not l or phase in ('lobby','result')) and phase not in ('pick','joker'))
        require(db['users'][u]['bal']>=r['fee'],'Insufficient points')
        require(not(l and r['mode']=='Team Up' and len(s)>3))
        s.append(u);r['vote']=None
        return
    require(u in s)
    if a=='partner':
        require(r['mode']=='Team Up' and phase in ('lobby','result') and u==r['host'] and v in s and v!=u and len(s)==4)
        j=s.index(v)
        s[2],s[j]=s[j],s[2]
        r['ready']=[]
        return
    if a=='tip':return dealer_tip(db,r,u,v)
    if a=='reveal':
        require(False,'Card visibility is decided by the round rules')
    if a=='chat':
        r['chat']=(r['chat']+[u+' • '+str(v)[:120]])[-12:];return
    if a=='leave':
        if phase=='play' and u in r['players']:leaveplay(db,r,u)
        if phase in ('pick','joker') and u in r['players']:
            r['players'].remove(u)
            if len(r['players'])<2:r.update(phase='lobby',turn='',deadline=0,jokerRank=None,jokerCard=None,jokerOptions=[])
            else:
                if r['dealer']==u:r['dealer']=bigcard(r)
                if phase=='joker':r.update(turn=clockwise(r,r['dealer'])[0],deadline=time()+15)
                elif r['turn']==u:r.update(turn=r['dealer'],deadline=time()+15)
        for arr in [s,r['ready'],r['sit']]:
            if u in arr:arr.remove(u)
        if r['host']==u and s:r['host']=s[0]
        if r['dealer']==u:r['dealer']=''
        r['vote']=None
        return
    if a=='sit' and not l and phase not in ('pick','joker'):
        if u in r['sit']:r['sit'].remove(u)
        else:r['sit'].append(u)
        return
    if a=='boot' and len(s)>1 and not l and r['host']==u and phase not in ('pick','joker'):
        r['vote']=dict(fee=amount(v,20),yes=[u]);return
    if a in ('yes','no') and r['vote']:
        vote=r['vote']
        if a=='no':r['vote']=None
        elif u not in vote['yes']:vote['yes'].append(u)
        return
    if phase in ('result','lobby'):
        if a=='ready':
            if u in r['ready']:r['ready'].remove(u)
            else:r['ready'].append(u)
            return
        require(a=='start' and u==r['host'] and all(x in r['ready'] for x in s if x not in r['sit']),'Everyone must be ready')
        start_next(db,r);return
    if phase=='pick':
        require(u==r['dealer'] and a=='deal');deal(db,r,v);return
    if phase=='joker':
        require(a=='chooseJoker');select_joker(db,r,u,v);return
    if not l:return cards_action(db,r,u,a,v)
    require(controller(r)==u,'Not your turn')
    r['miss'][u]=r['auto'][u]=0
    if a=='roll':player_roll(db,r)
    elif a=='move':move(db,r,int(v))
    else:require(False)

def start_next(db,r):
    if r['vote'] and set(r['vote']['yes'])==set(r['seats']):
        r['fee']=r['vote']['fee']
        r['vote']=None
    begin(db,r)

def tick(db,r,online,now):
    phase=r['phase']
    if not r['deadline']:return
    if phase=='result':
        if now>=r['deadline']:
            r['sit']=list(set(r['sit'])|set(r['seats']).difference(online))
            try:start_next(db,r)
            except ValueError:r['deadline']=0
        return
    if phase=='pick':
        if now>=r['deadline']:deal(db,r,r['mode'])
        return
    if phase=='joker':
        if now>=r['deadline']:select_joker(db,r,r['turn'],r['jokerOptions'][1])
        return
    l=r['game']=='Ludo'
    live=([u for u in r['players'] if u not in r['exit']+r['finished']] if l else r['active'])
    for u in live:
        if u in online:r['away'].pop(u,None)
        else:r['away'].setdefault(u,now)
    if live and not set(live)&online:
        if all(now-r['away'][x]>=60 for x in live):cancel(db,r)
        return
    t=controller(r) if l else r['turn']
    if t not in online and t not in r['grace']:
        r['grace'].append(t)
        r['deadline']=max(r['deadline'],r['away'][t]+60)
    if now<r['deadline']:return
    if r['offer']:
        r.update(offer=None,deadline=now+20)
        log(r,'All in expired')
        return
    if t not in online or not l:
        room_action(db,r,t,'leave' if l else 'pack')
        return
    misses=r['miss'][t]=r['miss'].get(t,0)+1
    if misses<=3:next_ludo(r);return
    if r['auto'].get(t,0)>=5:
        room_action(db,r,t,'leave');return
    r['auto'][t]=r['auto'].get(t,0)+1
    if not r['dice']:roll(r)
    if r['dice']:move(db,r,rng.choice(legal(r)))
    if r['phase']=='play' and r['auto'][t]>=5:
        room_action(db,r,t,'leave')

def view(r,u):
    z={k:v for k,v in r.items() if k not in ('salts','secret','cards','away','grace','blind','miss','auto')}
    if r['phase']=='play' and r['game']!='Ludo' and u in r['seen']:
        z['salt']=r['salts'][u]
    if r['phase']!='result':
        z.pop('evaluation',None);z.pop('comparison',None)
    else:
        z['evaluation']={x:e for x,e in r.get('evaluation',{}).items() if x in r['reveal']}
        z['openSalts']={x:r['salts'][x] for x in r['reveal']}
    if r['phase']=='play':
        if r['game']=='Ludo':
            z.update(control=controller(r),owner=owner(r),legal=legal(r))
        else:
            z.update(hand=r['cards'][u] if u in r['seen'] else [],target=side(r),count=r['blind'].get(u,0),due=due(r,u))
    return z
