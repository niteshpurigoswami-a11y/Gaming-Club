import json, subprocess
from test_club import fixture
from engine import view, showdown, VARIANTS, newroom, begin, lfinish, room_action, deal, select_joker, start_next
data=[]
def add(r=None):
    data.append(dict(me='a',room=view(r,'a') if r else None,bal=3000,online=['a','b'],history=[],requests={},ledger=[],friends=[],incoming=[],leaders=[[]],admin=dict(report='Example',users={},requests={},rooms=[],audit=[],commission=0)))
add()
for mode,n in [('Classic',2),('Classic',3),('Classic',4),('Team Up',4)]:
    add(newroom('TEST','a','Ludo',mode,n,5000))
    db,r=fixture(n,mode)
    r.update(turn='a')
    add(r)
    r.update(dice=6,last=6)
    add(r)
    r.update(turn='b',dice=0)
    add(r)
    if mode=='Team Up':r['pieces']['a']=r['pieces']['c']=[56]*4
    else:r['finished']=r['players'][:-1]
    assert lfinish(db,r)
    add(r)
for mode in VARIANTS:
    for n in range(2,9):
        db,r=fixture(n,mode,True)
        q=newroom('TEST','a','Teen Patti',mode,n,2000)
        add(q)
        q['seats']=r['seats'][:]
        begin(db,q)
        q['dealer']=q['turn']='a'
        add(q)
        r.update(turn='a')
        add(r)
        r['seen'].append('a')
        add(r)
        showdown(db,r,'Auto show')
        add(r)
        db,r=fixture(n,mode,True)
        for u in r['players'][1:]:room_action(db,r,u,'pack')
        add(r)
db,r=fixture(4,'Classic',True)
for u in r['players'][1:]:room_action(db,r,u,'pack')
start_next(db,r)
r.update(dealer='d',turn='d')
deal(db,r,'Choice Joker')
add(r)
subprocess.run(['node','test_ui.cjs'],input=json.dumps(data),text=True,check=True)
print(len(data),'screen states checked')
