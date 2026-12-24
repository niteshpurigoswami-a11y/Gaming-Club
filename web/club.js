
const $=id=>document.getElementById(id), root=$('root')
let state,ws,tab='Home',hi=localStorage.hi==='1',muted=false,skew=0,timer,connected=false,period=0,creating=''
const tr=(en,h)=>hi?h:en,pts=n=>Number((n/100).toFixed(2)).toLocaleString('en-IN')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(title,a,v=null,cls='')=>'<button class="'+cls+'" data-a="'+a+'" data-v="'+esc(JSON.stringify(v))+'">'+esc(title)+'</button>'
const go=(name,h)=>btn(tr(name,h),'tab',name,tab===name?'sel':'')
const panel=s=>'<div class="box">'+s+'</div>'
const row=(a,b)=>'<div class="row note"><span>'+a+'</span><b>'+b+'</b></div>'
const acts=(...s)=>'<div class="actions">'+s.join('')+'</div>'
const list=arr=>arr.map(x=>'<div class="note">'+esc(x)+'</div>').join('')
function toast(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3400)}
function send(a,v,fee){
 if(ws?.readyState!==1)return toast('Reconnecting…')
 ws.send(JSON.stringify({a,v,fee,id:state.room?.id,rev:state.room?.rev}))
}
function audio(name){if(!muted)new Audio('/'+name+'.mp3').play().catch(()=>{})}
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'×':'♫'}
$('language').onclick=()=>{hi=!hi;localStorage.hi=hi?'1':'0';state?draw():login()}
function login(){
 if(document.body)document.body.className='sign';sheet='';state=null;tab='Home'
 root.innerHTML='<div class="hero"><div class="crest">♛</div><h1>Gaming Club</h1><p>LUDO &nbsp; • &nbsp; TEEN PATTI</p><br><form id="login">'+tr('Member ID','सदस्य का नाम')+'<input required autocomplete="username" id="user" autocapitalize="off">'+tr('Password','पासवर्ड')+'<input required type="password" autocomplete="current-password" id="pass"><button class="wide gold">'+tr('Sign in','लॉग इन')+'</button></form><br><small>Invite only · Ask your club admin for access</small></div>'
 $('login').onsubmit=async e=>{
  e.preventDefault()
  let res=await fetch('/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({u:$('user').value,p:$('pass').value})})
  if(res.ok)connect();else toast('Check login or retry later')
 }
}
function connect(){
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
 ws.onmessage=e=>{
  let d=JSON.parse(e.data)
  if(d.preview){joinInfo=d.preview;sheet="join";draw();return}
  if(d.error)return toast(d.error)
  if(d.notice)return alert(d.notice)
  if(d.signal)return receive(...d.signal)
  connected=true
  if(state?.room&&!d.room)stopVoice()
  if(stream&&d.room){
   if(privateTeam&&d.room.phase!=='play')stopVoice()
   for(let u in peers)if(!d.room.seats.includes(u)){peers[u].close();delete peers[u]}
  }
  if(state?.room?.phase==='pick'&&d.room?.phase==='play')audio('card')
  if(state?.room?.game==='Ludo'&&d.room?.log?.slice(-1)[0]!==state.room.log.slice(-1)[0]&&d.room?.last)audio('roll')
  state=d;
  if(!d.temp&&!d.room&&!inviteCode&&typeof URLSearchParams!=='undefined'){
   const code=new URLSearchParams(location.search).get('join')
   if(/^[0-9A-F]{8}$/i.test(code||'')){inviteCode=code;sheet='join';history.replaceState({},'',location.pathname)}
  }
  skew=Date.now()/1000-d.now;draw()
 }
 ws.onclose=e=>{
  stopVoice();if(e.code===4001){connected=false;return login()}
  if(!connected)return login()
  connected=false;toast('Reconnecting…');setTimeout(connect,1200)
 }
}

const modes=['Classic','Team Up'],variants=['Classic','Muflis','AK47','Low Joker','High Joker','2 Card']
let sheet='',pick='Classic',count=2,entry=50,oldRoom=null,inviteCode='',joinInfo=null
const title=(a,b)=>'<div class="row">'+btn('‹','back')+'<h2>'+tr(a,b)+'</h2><span></span></div>'
const identity=u=>'<i class="avatar" style="--h:'+([...u].reduce((n,c)=>n*7+c.charCodeAt(0),0)%360)+'">'+u.slice(0,2).toUpperCase()+'</i>'
function cards(c){
 return '<span class="card '+(c?'':'back')+'" style="'+(/[♥♦]/.test(c)?'color:#d52242':'')+'">'+(c?c.replace('T','10'):'♛')+'</span>'
}
function art(l){return '<i class="art '+(l?'ludoArt':'pattiArt')+'"></i>'}
function lobby(){
 const l=creating==='Ludo'
 if(creating){
  const team=l&&pick==='Team Up'
  return title(creating,creating)+panel(art(l)+
    (l?acts(...modes.map(m=>btn(m,'mode',m,m===pick?'gold':''))):'<p class="center">♛ '+tr('Winner picks the next variant','विजेता अगला वेरिएंट चुनेगा')+'</p>')+
    '<label>'+tr(l?'Players':'Maximum players',l?'खिलाड़ी':'अधिकतम खिलाड़ी')+'</label>'+
    (team?'<h3>4 • 2 vs 2</h3>':acts(...(l?[2,3,4]:[2,3,4,5,6,7,8]).map(x=>btn(x,'size',x,count===x?'sel':''))))+
    '<label>'+tr(l?'Entry per player':'Boot per player',l?'प्रति खिलाड़ी एंट्री':'प्रति खिलाड़ी बूट')+' · '+(l?'50+':'20+')+'</label>'+
    '<input id="fee" inputmode="decimal" type="number" step=".01" min="'+(l?50:20)+'" value="'+entry+'">'+
    btn(tr('Create room','रूम बनाएँ'),'create',null,'wide gold big'))
 }
 return '<div class="welcome"><span>✦ &nbsp; PRIVATE CLUB &nbsp; ✦</span><h1>'+tr('Game night','आज का खेल')+'</h1></div>'+
 '<div class="tiles">'+['Ludo','Teen Patti'].map((g,i)=>'<button class="tile" data-a="new" data-v="'+esc(JSON.stringify(g))+'">'+art(!i)+'<strong>'+g+'</strong><small>'+(i?'2–8':'2–4')+' '+tr('players','खिलाड़ी')+'</small><b>'+tr('Play','खेलें')+' ▶</b></button>').join('')+'</div>'+
 btn(tr('Join friends','दोस्तों से जुड़ें')+'  ↗','sheet','join','wide violet big')+
 '<div class="center footnote">'+tr('Create a private room or join with a code','नया रूम बनाएँ या कोड से जुड़ें')+'</div>'+
 (state.history.length?'<div class="recent">'+row(tr('Last match','पिछला मैच')+' • '+state.history.slice(-1)[0].game,btn(tr('Results','नतीजे'),'sheet','history'))+'</div>':'')
}
function sheetUI(r){
 if(!sheet)return ''
 const u=state.me,s=state
 let content=''
 if(sheet==='join')content=joinInfo?panel('<h2>'+joinInfo[1]+' • '+esc(joinInfo[2])+'</h2>'+row('Room',esc(joinInfo[0]))+row('Seats',joinInfo[4])+row('Per player',pts(joinInfo[3])+' pts')+btn(tr('Join now','जुड़ें'),'confirmed',null,'gold wide')):'<label>'+tr('Enter room code','रूम कोड डालें')+'</label><input id="code" maxlength="8" value="'+esc(inviteCode)+'" placeholder="8 digit code">'+btn(tr('Join room','रूम में जुड़ें'),'join',null,'gold wide')
 if(sheet==='history')content=s.history.slice().reverse().map(m=>row(m.game+' • '+m.mode,pts((m.awards[u]||0)-m.paid[u])+' pts')).join('')
 if(sheet==='chat')content=list(r.chat)+'<input id="msg" maxlength="120" placeholder="Message">'+acts(...['👏','😄','👍','🔥'].map(x=>btn(x,'chat',x)),btn('Send','chat',null,'gold'))
 if(sheet==='options')content=acts(btn('Share link','share'),btn('Invite friend','invite'),btn('Copy code','copy'),
   r.phase==='play'||r.phase==='result'?btn('Fair play receipt','proof'):'',
   r.mode==='Team Up'&&r.phase==='play'?btn('Team mic','team'):'',
   r.game!=='Ludo'&&r.phase!=='pick'?btn(r.sit.includes(u)?'Sit in':'Sit out','sit'):'',
   r.game!=='Ludo'&&r.host===u&&r.phase!=='pick'?btn('Change boot','boot'):'',
   btn(tr('Leave room','रूम छोड़ें'),'leave',null,'red'))+list(r.log)
 if(sheet==='all')content='<h3>All in • 10%</h3><p>'+tr('Equal points from both players','दोनों खिलाड़ियों से बराबर अंक')+'</p><input type="number" inputmode="decimal" id="each" placeholder="Points">'+btn('Send offer','offer',null,'gold wide')
 return '<div class="shade"><section class="drawer"><div class="row"><h2>'+sheet.toUpperCase()+'</h2>'+btn('×','close')+'</div>'+content+'</section></div>'
}

function admin(){
 let a=state.admin
 return panel('<h2>Club control</h2>'+a.report+'<p>All time • '+pts(a.commission)+' admin pts</p>'+acts(btn(state.maintenance?'Resume':'Maintenance','admin',['pause']),btn('New member','useradd'),btn('Reverse ID','reverse')))+
 panel('<h3>Requests</h3>'+Object.entries(a.requests).map(([k,q])=>q.user+' • '+(q.tg?'Join':pts(q.n)+' pts')+acts(btn('Approve','admin',['approve',[k,null]],'green'),!q.tg?btn('Edit','edit',k):'',btn('Reject','admin',['reject',[k,null]],'red'))).join(''))+
 panel('Review flags'+list(a.reviews||[]))+panel('Live rooms'+a.rooms.map(([id,g,p,n])=>row(id+' '+g+' '+p+' • '+n,p==='play'?btn('Refund','admin',['refund',id]):'')).join(''))+
 panel(Object.entries(a.users).map(([u,[b,locked]])=>u+' • '+pts(b)+acts(btn('± Points','adjust',u),btn('Reset','admin',['reset',u]),u==='admin'?'':btn(locked?'Enable':'Block','admin',['block',u]))).join(''))+panel(list(a.audit.slice().reverse()))
}
function page(){
 const s=state
 if(tab==='Admin')return admin()
 if(tab==='Friends')return panel(btn(tr('Add friend','दोस्त जोड़ें'),'friend',null,'wide')+s.incoming.map(u=>row(u,btn('Accept','friend',u))).join('')+s.friends.map(u=>row(u,s.online.includes(u)?'● Online':'Offline')).join(''))
 if(tab==='Wallet')return panel(btn(tr('Request free points','फ्री पॉइंट माँगें'),'request',null,'gold wide')+Object.values(s.requests).map(q=>row('Pending',pts(q.n))).join('')+s.ledger.slice().reverse().map(x=>row(x.why+'<br><small>'+new Date(x.at*1000).toLocaleDateString()+' • '+x.id+'</small>',pts(x.delta))).join(''))
 if(tab==='Ranking')return panel(acts(...['24h','7d','30d','All'].map((t,i)=>btn(t,'period',i,i===period?'gold':'')))+s.leaders[period].map(([u,n],i)=>row((i+1)+'. '+u,n+' wins')).join(''))
 if(tab==='Profile')return panel(acts(btn('Password','password'),btn('Logout','logout'),s.admin?btn('Admin','tab','Admin','gold'):'' )+'<p>Gaming Club • '+s.me+'</p>Free points only. No deposits, purchases, transfers or cash redemption.')
 return lobby()
}
const colors=['#ed394f','#12a754','#ffbe18','#1b76e8']
const rotate=([x,y],n)=>{for(let i=0;i<n;i++) [x,y]=[14-y,x];return [x,y]}
const base=[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]]
function board(r){
 const track=colors.flatMap((_,i)=>base.map(p=>rotate(p,i)))
 let svg='<svg class="board" viewBox="-0.2 -0.2 15.4 15.4"><rect x="-.2" y="-.2" width="15.4" height="15.4" fill="#ffc862" rx=".45"/><rect width="15" height="15" fill="white" rx=".3"/>'
 svg+='<defs>'+colors.map((c,i)=>'<radialGradient id="g'+i+'" cx=".32" cy=".21" r=".8"><stop stop-color="white"/><stop offset=".28" stop-color="'+c+'"/><stop offset=".72" stop-color="'+c+'"/><stop offset="1" stop-color="#15102f"/></radialGradient>').join('')+'</defs>'
 function cell([x,y],fill){svg+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+fill+'" stroke="#455c79" stroke-width=".025"/>'}
 track.forEach((p,i)=>{cell(p,i%13===0?colors[i/13]:'#fff');if([0,8].includes(i%13))svg+='<text x="'+(p[0]+.5)+'" y="'+(p[1]+.74)+'" text-anchor="middle" font-size=".7" fill="'+(i%13?'#707c94':'white')+'">★</text>'})
 colors.forEach((c,i)=>{
  svg+='<g transform="rotate('+90*i+' 7.5 7.5)"><rect width="6" height="6" rx=".2" fill="'+c+'"/><rect x=".75" y=".75" width="4.5" height="4.5" rx=".55" fill="#fff"/><path fill="'+c+'" d="M6 6L7.5 7.5L6 9Z"/></g>'
  for(let x=1;x<=5;x++)cell(rotate([x,7],i),c)
 })
 let stacks={}
 for(let [u,arr] of Object.entries(r.pieces))arr.forEach((k,j)=>{
  let i=r.colors[u],c=colors[i]
  if(r.exit.includes(u)&&r.mode!=='Team Up')return
  let p=k<0?rotate([1.5+2*(j%2),1.5+2*Math.floor(j/2)],i):k<=50?track[(k+13*i)%52]:rotate([k-50,7],i)
  ;(stacks[p]||(stacks[p]=[])).push({p,c,j,id:u+j,active:r.control===state.me&&r.owner===u&&r.legal.includes(j)})
 })
 for(let items of Object.values(stacks))items.forEach(({p,c,j,id,active},i)=>{
  let x=p[0]+.5,y=p[1]+.5
  let scale=kScale()
  function kScale(){
    if(items.length===1)return p[0]%1?1.75:1.03
    const cols=Math.ceil(Math.sqrt(items.length))
    x+=((i%cols)-(cols-1)/2)/cols
    y+=(Math.floor(i/cols)-(Math.ceil(items.length/cols)-1)/2)/cols
    return 1.06/cols
  }
  const ink='url(#g'+colors.indexOf(c)+')'
  svg+=`<g data-piece="${id}" ${active?'class="playable" data-a="move" data-v="'+j+'"':''} transform="translate(${x} ${y}) scale(${scale})"><g>
    <ellipse rx=".49" ry=".17" cy=".37" fill="#13204866"/>
    ${active?'<circle r=".6" fill="#ffe14888" stroke="#fff364" stroke-width=".12"/>':''}
    <path d="M-.16 -.16 Q-.18 .14 -.42 .28 C-.53 .58 .53 .58 .42 .28 Q.18 .14 .16 -.16Z" fill="${ink}" stroke="#0004" stroke-width=".035"/>
    <circle cy="-.27" r=".32" fill="${ink}"/><ellipse cx="-.1" cy="-.41" rx=".09" ry=".05" fill="white"/>
    ${active?'<text y=".3" text-anchor="middle" font-size=".36" font-weight="900" stroke="#081033" stroke-width=".03" fill="white">'+(j+1)+'</text>':''}
    <circle r=".57" fill="transparent"/></g></g>`
 })
 return svg+'</svg>'
}



function seat(r,u,i){
 if(!u)return '<div class="vacant"></div>'
 const l=r.game==='Ludo',live=r.phase==='play',turn=r.turn===u,playing=r.players.includes(u)
 const status=live&&r.exit.includes(u)?'Left':!state.online.includes(u)?'Offline':r.sit.includes(u)&&!live?'Sit out':!live?(r.ready.includes(u)?'Ready':'Waiting'):!playing?'Next':l?(r.finished.includes(u)?'Home':r.pieces[u].filter(x=>x===56).length+'/4'):!r.active.includes(u)?'Pack':r.seen.includes(u)?'Seen':'Blind'
 return '<div class="seat '+(turn?'hot ':'')+(status==='Pack'?'fold':'')+'" style="--edge:'+(l?colors[live?r.colors[u]:i]:'#ffcc67')+'">'+identity(u)+'<div><b>'+(r.dealer===u?'♛ ':'')+(state.me===u?tr('You','आप'):u)+'</b><small>'+status+(l?'':' · '+pts(r.balances?.[u]||0))+'</small></div></div>'
}
function playLudo(r,u){
 const p=i=>seat(r,r.players.find(x=>r.colors[x]===i))
 const mine=r.control===u
 const moving=mine&&r.dice
 const label=moving?tr('Tap a glowing piece','चमकती गोटी चुनें'):mine?tr('Roll dice','पासा फेंकें'):r.control
 return '<div class="ludoGame"><div class="duo">'+p(0)+p(1)+'</div>'+board(r)+'<div class="duo">'+p(3)+p(2)+'</div>'+
 '<div class="rollBar"><div class="die" id="die">'+('⚀⚁⚂⚃⚄⚅'[(r.last||1)-1])+'</div>'+
 (mine&&!moving?btn(label,'roll',null,'green big'):'<b>'+label+'</b>')+'</div>'+
 '<div class="help">'+(moving?acts(...r.legal.map(j=>btn('● '+(j+1),'move',j,'tokenBtn'))):esc(r.log.slice(-1)[0]||'✦'))+'</div></div>'
}
function playCards(r,u){
 const mine=r.turn===u,active=r.active.includes(u),seen=r.seen.includes(u),two=r.active.length===2
 let hand=r.hand.length?r.hand:Array(r.mode==='2 Card'?2:3).fill('')
 let circle=r.players.slice(),start=circle.indexOf(u)
 if(start>0)circle=circle.slice(start).concat(circle.slice(0,start))
 let chairs=circle.map((x,i)=>{
  const a=i*2*Math.PI/circle.length
  return '<div class="chair" style="left:'+(50-39*Math.sin(a))+'%;top:'+(50+44*Math.cos(a))+'%">'+seat(r,x)+'</div>'
 }).join('')
 let table='<div class="oval"><div class="rail"></div>'+chairs+'<div class="middle"><div class="chips"><i></i><i></i><i></i></div><b>◆ '+pts(r.pot)+'</b><small> / '+pts(r.fee*250)+'</small><div class="hand">'+(active?hand.map(cards).join('')+(r.mode==='2 Card'?cards('★'):''):'Watching')+'</div></div></div>'
 let controls=''
 if(active){
  if(r.offer)controls='All in • '+pts(r.offer.each)+' each • 10% '+(mine?'…':acts(btn('Accept','accept',null,'green'),btn('Reject','reject')))
  else controls=acts(btn(tr('Pack','पैक'),'pack',null,'red'),!seen?btn(tr('See cards','पत्ते देखें'),'see'):'',
    mine?btn((seen?'Seen':'Blind '+(r.count+1)+'/3')+' · '+pts(r.due),'call',null,'green'):'',
    mine&&r.target?btn('Side show · '+r.target,'side',null,'violet'):'',
    mine&&two?btn('Show · '+pts(r.due),'show')+(!r.offered?btn('All in','sheet','all','gold'):''):'')
 }
 return '<div class="pattiGame">'+table+'<div class="controls">'+controls+'</div></div>'
}
function table(r,u){
 const l=r.game==='Ludo',host=r.host===u,playing=r.phase==='play'
 let out='<div class="toolbar">'+btn('☰','sheet','options')+btn(r.id+' ⧉','copy',null,'roomcode')+btn(stream?'Mute':'Mic','mic')+btn('✉','sheet','chat')+'</div>'+
 '<div class="matchline"><b>'+r.mode+'</b><span>◆ '+pts(r.fee)+'</span><span>'+r.seats.length+'/'+r.n+'</span><b id="clock"></b></div>'
 if(r.vote)out+=acts(btn('✓ Boot '+pts(r.vote.fee)+' ('+r.vote.yes.length+')','yes'),btn('Reject','no'))
 if(playing)return out+(l?playLudo(r,u):playCards(r,u))
 if(r.phase==='result'){
  const m=r.result
  out+='<div class="victory"><h1>♛ '+(m.winners.join(' & ')||m.reason)+'</h1>'+Object.keys(m.paid).map(x=>row(x+(r.reveal[x]?' • '+r.reveal[x].join(' '):''),pts(m.awards[x]||0))).join('')+row('Club',pts(m.admin))+(m.reason==='Last standing'&&m.winners.includes(u)&&!r.reveal[u]?btn('Reveal my cards','reveal'):'')+'</div>'
 }
 if(r.phase==='pick')return out+panel('<h2>♛ '+r.dealer+'</h2>'+(r.turn===u?tr('Choose & deal','वेरिएंट चुनें')+'<div class="choices">'+variants.map(x=>btn(x,'deal',x,x===r.mode?'gold':'')).join('')+'</div>':'Choosing variant…')+list(r.log))
 if(r.phase==='lobby')out+='<h1 class="center">'+r.game+'</h1>'+btn(tr('Invite friends','दोस्तों को बुलाएँ')+' ↗','share',null,'wide violet')
 out+='<div class="seats">'+r.seats.map((x,i)=>seat(r,x,i)).join('')+'</div>'
 if(r.mode==='Team Up')out+=panel('A • '+[r.seats[0],r.seats[2]].join(' & ')+' / B • '+[r.seats[1],r.seats[3]].join(' & ')+(host&&r.seats.length===4?acts(...r.seats.slice(1).map(x=>btn('Pair '+x,'partner',x))):''))
 const ready=r.ready.includes(u),canStart=(l?r.seats.length===r.n:r.seats.length-r.sit.length>=2)&&r.seats.every(x=>r.ready.includes(x)||r.sit.includes(x))
 out+=acts(btn(ready?'✓ Ready':tr('Ready','तैयार'),'ready',null,ready?'':'green big'),host&&canStart?btn(tr('Start','शुरू करें'),'start',null,'gold big'):'',!l?btn(r.sit.includes(u)?'Sit in':'Sit out','sit'):'')
 if(!canStart&&r.phase==='lobby')out+='<p class="center">'+tr('Everyone taps Ready before the host starts','शुरू करने के लिए सभी तैयार दबाएँ')+'</p>'
 return out+panel(l?(r.mode==='Team Up'?'Partners split 95% • after an exit 90%':({2:'95 / 0',3:'60 / 35 / 0',4:'55 / 27.5 / 12.5 / 0'})[r.n]+' % by place • club 5%'):'Blind ×1 • Seen ×2 • 3 blinds • cap ×250 • Club 5% • All in 10%')
}
root.oninput=e=>{if(e.target.id==='fee')entry=Number(e.target.value)||0}
function draw(){
 const s=state,u=s.me,r=s.room
 if(document.activeElement?.id==='fee'&&creating)entry=Number($('fee').value)||0
 if(sheet&&['join','history'].includes(sheet)&&r)sheet=''
 if(!r&&!['join','history'].includes(sheet))sheet=''
 if(sheet==='all'&&(!r||r.turn!==u||r.phase!=='play'))sheet=''
 if(r){creating='';if(oldRoom?.id!==r.id)tab='Home'}
 $('language').textContent=hi?'EN':'हिंदी'
 const focus=document.activeElement?.id,cache={}
 root.querySelectorAll('input').forEach(x=>{if(x.id!=='fee')cache[x.id]=x.value})
 if(document.body)document.body.className=(r?'inRoom ':'')+((r?.game||creating)==='Teen Patti'?'casino ':'')+(r?.phase==='play'?'playing':'')
 if(s.temp){root.innerHTML=panel('Change temporary password • 10+ characters<input type="password" id="newpass">'+btn('Save','password'));return}
 const me='<div class="identity">'+identity(u)+'<b>'+u+'</b>'+btn('◆ '+pts(s.bal),'tab','Wallet','coin')+'</div>'
 const nav='<nav>'+go('Home','होम')+go('Friends','दोस्त')+go('Wallet','अंक')+go('Ranking','रैंक')+go('Profile','प्रोफ़ाइल')+'</nav>'
 const pos={}
 root.querySelectorAll('[data-piece]').forEach(x=>pos[x.dataset.piece]=x.getBoundingClientRect())
 root.innerHTML=(s.maintenance?'Maintenance':'')+(r?table(r,u):me+(tab==='Home'?'':title(tab,({Friends:'दोस्त',Wallet:'अंक',Ranking:'रैंक',Profile:'प्रोफ़ाइल',Admin:'एडमिन'})[tab]))+page()+(creating?'':nav))+sheetUI(r)
 if(r?.game==='Teen Patti'&&r.phase==='play'&&(oldRoom?.phase!=='play'||oldRoom?.hand?.length!==r.hand.length))root.classList?.add('dealing');else root.classList?.remove('dealing')
 if(r?.phase==='play'&&r.game==='Ludo'&&oldRoom?.phase==='play'&&oldRoom.id===r.id){
  if(r.proof.length!==oldRoom.proof.length)$('die')?.classList?.add('tumble')
  root.querySelectorAll('[data-piece]').forEach(x=>{
   const a=pos[x.dataset.piece],b=x.getBoundingClientRect()
   if(a&&x.animate&&(a.x!==b.x||a.y!==b.y)){
    const ratio=x.getScreenCTM()?.a||1,dx=(a.x-b.x)/ratio,dy=(a.y-b.y)/ratio
    x.firstElementChild.animate([{translate:dx+'px '+dy+'px'},{translate:'0 0'}],{duration:320,easing:'ease-out'})
   }
  })
 }
 oldRoom=r
 for(let [k,v] of Object.entries(cache))if($(k))$(k).value=v
 if(focus&&$(focus))$(focus).focus()
 if(hi){
  const labels={'Start':'शुरू करें','Exit':'बाहर','Send':'भेजें','Back':'वापस','Pack':'पैक','Show':'शो','Invite':'बुलाएँ','Accept':'स्वीकार','Reject':'मना करें','Logout':'लॉग आउट','Password':'पासवर्ड','Agree':'सहमत','Sit out':'अगला राउंड छोड़ें','Sit in':'फिर खेलें','Admin':'एडमिन','Reveal my cards':'मेरे पत्ते दिखाएँ','Team mic':'टीम माइक','Share link':'लिंक भेजें','Copy code':'कोड कॉपी करें','Invite friend':'दोस्त को बुलाएँ','Change boot':'बूट बदलें','Mic':'माइक','Mute':'म्यूट'}
  root.querySelectorAll('button').forEach(b=>{if(labels[b.textContent])b.textContent=labels[b.textContent]})
 }
 clock()
}

function clock(){if(state?.room&&$("clock"))$("clock").textContent=state.room.deadline?Math.max(0,Math.ceil(state.room.deadline-Date.now()/1000+skew))+'s':''}
setInterval(clock,300)
root.onclick=e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 let a=b.dataset.a,v=JSON.parse(b.dataset.v)
 if(a==='tab'){tab=v;creating='';return draw()}
 if(a==='new'){creating=v;pick='Classic';count=v==='Ludo'?2:8;entry=v==='Ludo'?50:20;return draw()}
 if(a==='sheet'){sheet=v;joinInfo=null;return draw()}
 if(a==='close'){sheet='';return draw()}
 if(a==='back'){creating='';tab='Home';return draw()}
 if(a==='mode'||a==='size'){
   entry=Number($('fee').value)||0
   if(a==='mode')pick=v
   else count=v
   return draw()
 }
 if(a==='share'){
   const url=location.origin+'/?join='+state.room.id
   if(navigator.share)return navigator.share({title:'Gaming Club',text:'Room '+state.room.id,url}).catch(()=>{})
   return navigator.clipboard.writeText(url).then(()=>toast('Link copied')).catch(()=>prompt('Copy invite',url))
 }
 if(a==='confirmed'){sheet='';send('join',joinInfo[0],joinInfo[3]);return draw()}
 if(a==='offer'){v=$('each').value;sheet='';send('all',v);return draw()}
 if(a==='period'){period=v;return draw()}
 if(a==='proof')return proof()
 if(a==='copy')return navigator.clipboard.writeText(state.room.id).then(()=>toast('Copied'))
 if(a==='mic'||a==='team')return voice(a==='team')
 if(['leave','pack'].includes(a)&&!confirm(a==='pack'?'Pack this hand?':'Exit room? Exit rules apply.'))return
 if(a==='create')v=[creating,pick,pick==='Team Up'?4:count,$('fee').value]
 if(a==='join')return send('preview',$('code').value.trim())
 if(a==='chat'){v=v||$('msg').value.trim();$('msg').value='';if(!v)return}
 if(a==='password')v=$('newpass')?.value||prompt('New password • minimum 10 characters')
 if(a==='admin'&&!confirm('Confirm '+v[0]+'?'))return
 if(!v&&['all','boot','request','friend','invite','useradd','reverse'].includes(a))v=prompt(({all:'Equal points per player • 10% commission',boot:'New boot • min 20',request:'Free points • min 100',friend:'Member login',invite:'Telegram friend login',useradd:'Lowercase login',reverse:'Transaction ID'})[a])
 if(a==='useradd'||a==='reverse'){if(!v)return;v=[a==='useradd'?'createUser':a,v];a='admin'}
 if(a==='edit'||a==='adjust'){let n=prompt(a==='edit'?'Approved points':'Signed points e.g. 100 or -50');if(!n)return;v=[a==='edit'?'approve':a,[v,n]];a='admin'}
 if(v===null&&['request','all','friend','boot','invite','password'].includes(a))return
 send(a,v)
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js')
connect()

function proof(){
 const r=state.room
 const data={id:r.id,round:r.round,next:r.commit,rolls:r.proof,hands:r.commitments,open:r.reveal,salts:r.openSalts||{}}
 if(r.salt){data.open={...data.open,[state.me]:r.hand};data.salts[state.me]=r.salt}
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 link.download='proof-'+r.id+'-'+r.round+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
