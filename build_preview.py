from test_club import fixture
from engine import *
from pathlib import Path
from unittest.mock import patch
import json,base64
web=Path('web')
def screen(i,actions=()):
 n=8 if i in (2,5,6) else 4
 db,r=fixture(n,'Team Up' if i==3 else 'Low Joker' if i==5 else 'Classic',i in (2,5,6,7,8))
 if i==3:
    r.update(turn='a',last=4)
    r['pieces']['a']=[56]*4
    r['pieces']['c']=[3,56,56,56]
 if i==4:
    r['finished']=['a','b','c']
    lfinish(db,r)
 if i==5:
    r['cards']=dict(zip('abcdefgh',[
        ['A♠','A♥','3♣'],['8♥','9♥','T♥'],['Q♠','Q♦','4♣'],['K♣','K♥','2♦'],
        ['5♦','7♦','8♦'],['6♣','7♣','9♣'],['J♥','J♣','4♦'],['A♦','Q♥','T♠']]))
    r['commitments']={u:digest(r['salts'][u]+','.join(cards)) for u,cards in r['cards'].items()}
    for u in 'bc':room_action(db,r,u,'pack')
    showdown(db,r,'Auto show')
 if i==6:
    for u in r['players'][1:]:room_action(db,r,u,'pack')
 if i in (7,8):
    for u in r['players'][1:]:room_action(db,r,u,'pack')
    start_next(db,r)
    r['turn']=r['dealer']='d'
    with patch('engine.rng.choice',return_value='T♠'):deal(db,r,'Choice Joker')
    if i==8:
        select_joker(db,r,'a',actions[0][1])
        actions=()
 if i==1:r.update(turn='a',dice=0,last=0);r['pieces'].update(a=[-1,-1,17,4],b=[-1,3,-1,22],c=[-1,-1,6,28],d=[-1,-1,-1,20])
 if i==2:r.update(turn='a',seen=['h','d','e'],dealer='c')
 if i==2:
    r['cards']['a']=['A♠','K♥','Q♣']
    r['cards']['h']=['5♠','3♣','8♥']
    r['log']=['Classic']
 for act,v in actions:
    if act=='roll':
        # Select a reproducible example for the disconnected tutorial only.
        while verify_roll(r['secret'],6)!=5:next_dice(r)
    room_action(db,r,'a',act,v)
 names=dict(zip('abcdefgh',['Nitesh','Vikram','Sahil','Riya','Kunal','Aman','Meera','Ravi']))
 def rename(d):
    if isinstance(d,list):return list(map(rename,d))
    if isinstance(d,dict):return {names.get(k,k):rename(v) for k,v in d.items()}
    if isinstance(d,str):return names.get(d,d)
    return d
 r.update(id='0A13E19B',balances={x:1000000+r['fee']-r['paid'].get(x,0) for x in r['players']},deadline=2000000000 if i!=4 else 0)
 return rename(dict(me='a',bal=1000000,room=view(r,'a') if i else None,online=r['seats'],history=[],ledger=[],friends=[],incoming=[],leaders=[[],[],[],[]],requests={}))
pages=[screen(i) for i in range(5)]
roll1=[('roll',None)]
see=[('see',None)]
for i,actions in [(1,roll1),(1,roll1+[('move',2)]),(1,roll1+[('move',3)]),(3,roll1),
                  (2,see),(2,[('call',None)]),(2,see+[('call',None)]),(2,see+[('side',None)]),
                  (2,[('pack',None)])]:
    pages.append(screen(i,actions))
pages.append(screen(5))
pages.append(screen(6))
pages.append(screen(7))
for choice in ['9','T','J']:pages.append(screen(8,[('chooseJoker',choice)]))
for page in pages:page['avatars']=dict(zip(page['online'],[0,4,2,1,6,3,5,8]))
if __name__=='__main__':print(json.dumps(pages))

def build():
    def uri(name,kind):
        return 'data:image/'+kind+';base64,'+base64.b64encode((web/name).read_bytes()).decode()
    face=uri('faces.jpg','jpeg')
    css=(web/'style.css').read_text().replace('atlas.webp',uri('atlas.webp','webp')).replace('faces.jpg',face)
    css+='.demoBar{min-height:48px;overflow-x:auto;justify-content:flex-start!important;background:#070e24;display:flex;gap:3px;justify-content:center;align-items:center;font-size:11px}.demoBar button{padding:4px 4px;min-height:32px;font-size:12px}.playing main,.playing.casino main,.showdown.casino main{height:auto;min-height:calc(100dvh - 48px)}'
    arena=(web/'arena.js').read_text().replace("'faces.jpg'",repr(face)).replace("'felt.webp'",repr(uri("felt.webp","webp"))).replace("'dealer.webp'",repr(uri('dealer.webp','webp')))
    js=(web/'club.js').read_text().split("if('serviceWorker'")[0].replace('setInterval(clock,300)','').replace('localStorage.hi','demoLang').replace('dealer.webp',uri('dealer.webp','webp'))
    js=js.replace('if(!b)return','''if(!b)return
 if(practice(b.dataset.a,JSON.parse(b.dataset.v)))return
 if(!['tab','new','entry','mode','size','back','period','close','sheet'].includes(b.dataset.a))return toast('Preview only • Run demo.py to play')''')
    js='let demoLang="0",stream=null;\n'+arena+'\n'+js+'\nconst pages='+json.dumps(pages)+''';
 let step=0
 const paths={1:{roll:5},5:{move2:6,move3:7},3:{roll:8},2:{see:9,call:10,pack:13},9:{call:11,side:12,pack:13},16:{chooseJoker9:17,chooseJokerT:18,chooseJokerJ:19}}
 function practice(action,value){
   const next=paths[step]?.[['move','chooseJoker'].includes(action)?action+value:action]
   if(next===undefined)return false
   step=next
   state=pages[next]
   state.room.deadline=Date.now()/1000+15
   draw()
   if(!paths[step])toast('Demo complete • Tap the game above to replay')
   return true
 }
 function switchPage(i){
 step=i
 state=pages[i];sheet='';tab='Home';creating='';oldRoom=null
 if(state.room?.deadline)state.room.deadline=Date.now()/1000+15
 draw()
 }
 switchPage(0)'''
    html=(web/'index.html').read_text().split('<script')[0]
    html=html.split('<link')[0]+'<style>'+css+'</style></head><body><aside class="demoBar"><small>Demo</small>'+''.join(f'<button onclick="switchPage({i})">{t}</button>' for i,t in [(0,'Lobby'),(1,'Ludo'),(2,'Teen Patti'),(3,'Teams'),(4,'Ludo result'),(14,'Showdown'),(15,'Pack win'),(16,'Choice Joker')])+'</aside>'+html.split('<body>')[1]
    Path('Preview.html').write_text(html+'<script>'+js+'</script></body></html>')
