import json, subprocess
from test_club import fixture
from engine import view,showdown
data=[]
for mode,teen in [('Team Up',False),('2 Card',True)]:
    db,r=fixture(4,mode,teen)
    if teen:r['seen'].append('a')
    def add(room):
        data.append(dict(me='a',room=room,bal=3000,online=['a','b'],history=[],requests={},ledger=[],friends=[],incoming=[],leaders=[[]],admin=dict(users={},requests={},rooms=[],audit=[],commission=0)))
    add(None);add(view(r,'a'))
    if teen:
        showdown(db,r,'Auto show')
        add(view(r,'a'))
subprocess.run(['node','test_ui.cjs'],input=json.dumps(data),text=True,check=True)
