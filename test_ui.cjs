// Runs the screen rendering functions with real server snapshots piped by ui_fixture.py.
// A mock DOM exercises rendering logic, not browser layout.
const vm=require('node:vm'), fs=require('node:fs')
const elements={}
const context=vm.createContext({
  document:{body:{},getElementById:id=>elements[id]??={querySelectorAll:()=>[],value:''}},
  location:{protocol:'http:',host:'localhost'},WebSocket:class{},navigator:{},localStorage:{},setInterval:()=>{},clearTimeout:()=>{},setTimeout:()=>{}
})
for(const file of ['arena','club','voice'])vm.runInContext(fs.readFileSync('web/'+file+'.js','utf8'),context)
for(const snap of JSON.parse(fs.readFileSync(0,'utf8'))){
 for(const lang of [true,false]){
 context.lang=lang;context.snap=snap
 vm.runInContext("hi=lang;tab='Home';state=snap; draw()",context)
 const h=elements.root.innerHTML,r=snap.room
 if(!h||/undefined|NaN/.test(h))throw Error('Render failed '+h.slice(-200))
 if(r?.game==='Teen Patti'&&['play','result'].includes(r.phase)){
   const wide=vm.runInContext('playCards(state.room,state.me,true)',context)
   if(!wide.includes('viewBox="0 0 720 330"')||/undefined|NaN/.test(wide))throw Error('landscape table')
   if((wide.match(/data-seat=/g)||[]).length!==r.players.length)throw Error('landscape seats')
   if(r.phase==='result'&&r.result.winners.length&&!wide.includes(lang?'विजेता':'WINNER'))throw Error('winner on table')
   if(r.phase==='result'&&/data-a="(?:call|see|pack|show|side|reveal)"/.test(h+wide))throw Error('actions on finished hand')
   if(r.phase==='result'){
    for(const html of [h,wide]){
     if((html.match(/data-hand="open"/g)||[]).length!==Object.keys(r.reveal).length)throw Error('missing open cards')
     for(const ev of Object.values(r.evaluation||{}))if(!html.includes(ev.category))throw Error('missing resolved category')
     if((html.match(/class="dealCard wildTransform"/g)||[]).length!==Object.values(r.evaluation||{}).reduce((s,e)=>s+e.wild.length,0))throw Error('missing transformed cards')
     if(r.result.reason==='Last standing'&&(html.match(/data-hand="hidden"/g)||[]).length!==1)throw Error('winner card backs')
     if(r.result.reason==='Last standing'&&Object.keys(r.reveal).length!==r.players.length-1)throw Error('packed cards not visible')
    }
   }
 }
 if(r?.phase==='play'){
   if(r.game==='Ludo'){
    if(vm.runInContext('((state.room.colors[state.me]+boardTurn(state.room,state.me))%4)',context)!==3)throw Error('own seat position')
    if((h.match(/data-die=/g)||[]).length!==r.players.length)throw Error('dice count')
    if((h.match(/data-a="roll"/g)||[]).length>1)throw Error('multiple enabled dice')
    if((h.match(/data-piece=/g)||[]).length!==4*r.players.length)throw Error('pieces')
    if(h.includes('data-a="roll"')!==(r.control===snap.me&&!r.dice))throw Error('roll')
    if(h.includes('data-a="move"')!==!!(r.control===snap.me&&r.dice&&r.legal.length))throw Error('move')
   }else{
    if((h.match(/class="chair"/g)||[]).length!==r.players.length)throw Error('seats')
    if(h.includes('data-a="see"')===r.seen.includes(snap.me))throw Error('see')
    if(!h.includes('data-a="call"'))throw Error('call')
   }
 }
 if(r?.phase==='joker'&&(h.match(/data-a="chooseJoker"/g)||[]).length!==(r.turn===snap.me?3:0))throw Error('joker selection')
 if(r?.phase==='pick'&&(h.match(/data-a="deal"/g)||[]).length!==7)throw Error('variant selection')
 if(r?.phase==='result'&&(h.match(/class="payout"/g)||[]).length!==Object.keys(r.paid).length)throw Error('result')
 if(r?.phase==='lobby'&&!h.includes('data-a="ready"'))throw Error('waiting')
 if(!snap.room)for(const page of ['Home','Wallet','Profile','Friends','Ranking','Admin']){
  vm.runInContext("tab='"+page+"';draw()",context)
 }
}
}
console.log('Render checks passed in Hindi and English')

vm.runInContext(`
for(let i=0;i<4;i++)for(let t=0;t<4;t++)for(let k=0;k<=56;k++){
 if(String(rotate(cell(i,k),t))!==String(cell((i+t)%4,k)))throw Error('rotated route')
}
if(!isWild(['5♣','3♥','8♠'],'3♥','Low Joker')||isWild(['5♣','3♥','8♠'],'8♠','Low Joker')||!isWild(['5♣','3♥','8♠'],'8♠','High Joker')||!isWild(['5♣','K♥','8♠'],'K♥','AK47'))throw Error('wild labels')
`,context)
console.log('Both orientations, rotated Ludo paths and joker indicators checked')
