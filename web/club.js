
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
 state=null;tab='Home'
 root.innerHTML='<div class="hero"><div class="dice">⚄</div><h1>Gaming Club</h1><p>LUDO &nbsp; • &nbsp; TEEN PATTI</p><br><form id="login">'+tr('Member ID','सदस्य का नाम')+'<input required autocomplete="username" id="user" autocapitalize="off">'+tr('Password','पासवर्ड')+'<input required type="password" autocomplete="current-password" id="pass"><button class="wide gold">'+tr('Sign in','लॉग इन')+'</button></form><br><small>Invite only · Ask your club admin for access</small></div>'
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
  if(d.preview){
   let [id,g,m,fee,n]=d.preview
   if(confirm(g+' • '+m+' • '+n+' seats • '+pts(fee)+' pts. Join?'))send('join',id,fee)
   return
  }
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
  if(state?.room?.game==='Ludo'&&d.room?.log?.at(-1)!==state.room.log.at(-1)&&d.room?.last)audio('roll')
  state=d;skew=Date.now()/1000-d.now;draw()
 }
 ws.onclose=e=>{
  stopVoice();if(e.code===4001){connected=false;return login()}
  if(!connected)return login()
  connected=false;toast('Reconnecting…');setTimeout(connect,1200)
 }
}
function card(c){
 return '<span class="card '+(c?'':'back')+'" style="'+(/[♥♦]/.test(c)?'color:#c1203e':'')+'">'+(c?c.replace('T','10'):'♛')+'</span>'
}
const modes=['Classic','Quick','One Token','Team Up'],variants=['Classic','Muflis','AK47','Low Joker','High Joker','2 Card']
function select(id,options){return '<select id="'+id+'">'+options.map(x=>'<option>'+x+'</option>').join('')+'</select>'}
function lobby(){
 const l=creating==='Ludo'
 if(creating)return panel('<h2>'+creating+'</h2>'+(l?'Mode'+select('mode',modes):'<p>Dealer chooses one of 6 variants each round.</p>')+'Seats'+select('size',l?[2,3,4]:[8,7,6,5,4,3,2])+(l?'Entry':'Boot')+' • pts<input id="fee" type="number" value="'+(l?50:20)+'">'+acts(btn('Back','new',''),btn(tr('Create room','रूम बनाएँ'),'create',null,'gold')))
 return '<div class="tiles"><button class="tile" data-a="new" data-v="&quot;Ludo&quot;"><span class="dice">⚄</span>LUDO</button><button class="tile" data-a="new" data-v="&quot;Teen Patti&quot;"><span>'+['A♠','K♥','Q♣'].map(card).join('')+'</span>TEEN PATTI</button></div>'+
 panel('<b>'+tr('Join a private room','प्राइवेट रूम में जुड़ें')+'</b><input id="code" maxlength="8" placeholder="Room code" autocapitalize="characters">'+btn(tr('Join room','जुड़ें'),'join',null,'gold wide'))+
 panel('<h3>'+tr('Recent games','पिछले गेम')+'</h3>'+state.history.slice().reverse().map(m=>row(m.game+' • '+m.mode,pts((m.awards[state.me]||0)-m.paid[state.me])+' pts')).join(''))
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
  ;(stacks[p]??=[]).push({p,c,j,active:r.control===state.me&&r.owner===u&&r.legal.includes(j)})
 })
 for(let items of Object.values(stacks))items.forEach(({p,c,j,active},i)=>{
  let x=p[0]+.5,y=p[1]+.5
  if(items.length>1){x+=i%2?.22:-.22;y+=i<2?-.22:.22}
  svg+='<g '+(active?'class="playable" data-a="move" data-v="'+j+'"':'')+' transform="translate('+x+' '+y+') scale('+(items.length>1?.63:1)+')"><circle cy=".09" r=".43" fill="#1c254c"/><circle r=".41" fill="'+c+'" stroke="'+(active?'#fffa47':'white')+'" stroke-width="'+(active?.14:.05)+'"/><circle cx="-.14" cy="-.14" r=".1" fill="#ffffffaa"/><text y=".15" text-anchor="middle" font-size=".39" font-weight="900" fill="#fff">'+(j+1)+'</text></g>'
 })
 return svg+'</svg>'
}


function seats(r){
 return '<div class="seats">'+r.seats.map(u=>{
 let l=r.game==='Ludo',live=r.phase==='play',playing=r.players.includes(u)
 let st=!state.online.includes(u)?'Offline':r.sit.includes(u)?'Sit out':!live?(r.ready.includes(u)?'Ready':'Waiting'):!playing?'Next':l?(r.finished.includes(u)?'Home':r.pieces[u].filter(x=>x===56).length+' home'):!r.active.includes(u)?'Pack':r.seen.includes(u)?'Seen':'Blind'
 return '<div class="seat '+(r.turn===u?'hot':'')+(st==='Pack'?' fold':'')+'">'+(l&&live&&playing?'<b style="color:'+colors[r.colors[u]]+'">● </b>':'')+(r.dealer===u?'♛ ':'')+u+(state.me===u?' • You':'')+'<br><small>'+st+'</small></div>'
 }).join('')+'</div>'
}
function play(r,u){
 let mine=r.turn===u
 if(r.game==='Ludo'){
  return seats(r)+board(r)+acts(r.control===u?(r.dice?r.legal.map(i=>btn('● '+(i+1),'move',i,'green')).join(''):btn(tr('Roll dice','पासा फेंकें')+' '+('⚀⚁⚂⚃⚄⚅'[r.last-1]||'⚄'),'roll',null,'gold roll')):'<b>⚄ '+(r.last||'–')+' • '+r.control+'</b>')
 }
 let active=r.active.includes(u),seen=r.seen.includes(u),two=r.active.length===2
 let hand=r.hand.length?r.hand:Array(r.mode==='2 Card'?2:3).fill('')
 let html='<div class="felt">'+seats(r)+'<h2>Pot • '+pts(r.pot)+'</h2><small>Max '+pts(r.fee*250)+' • '+(r.offer?'10':'5')+'%</small><div>'+(active?hand.map(card).join('')+(r.mode==='2 Card'?card('★'):''):'Watching')+'</div></div>'
 if(!active)return html
 if(r.offer)return html+panel('All in • '+pts(r.offer.each)+' each'+(mine?' • waiting':acts(btn('Accept','accept',null,'green'),btn('Reject','reject'))))
 return html+acts(!seen?btn(tr('See cards','पत्ते देखें'),'see'):'',mine?btn((seen?'Seen':'Blind '+(r.count+1)+'/3')+' • '+pts(r.due),'call',null,'gold'):'',mine&&r.target?btn('Side • '+r.target,'side'):'',mine&&two?btn('Show','show')+btn('All in','all'):'',btn('Pack','pack',null,'red'))
}
function table(r,u){
 let l=r.game==='Ludo',host=u===r.host
 let t='<div class="row"><h2>'+r.game+'</h2>'+btn(r.id+' ⧉','copy')+'</div><small>'+r.mode+' • '+pts(r.fee)+' pts • '+r.seats.length+'/'+r.n+' seats • '+(r.mode==='Team Up'&&r.exit.length?10:5)+'%</small><div class="row"><b>'+(r.turn?'▶ '+r.turn:r.phase.toUpperCase())+'</b><b id="clock"></b></div>'
 if(r.phase==='play')t+=play(r,u)
 else {if(r.phase==='lobby')t+=panel(l?(r.mode==='Team Up'?'Partners share 95% equally • after an exit 90%.':({2:'95 / 0',3:'60 / 35 / 0',4:'55 / 27.5 / 12.5 / 0'})[r.n]+' % by place • no third six • pairs block'):'Blind ×1 • Seen ×2 • 3 blinds • cap ×250 • All in 10%')
  if(r.phase==='result'){
   let m=r.result
   t+=panel('<h2>♛ '+(m.winners.join(' & ')||m.reason)+'</h2>'+Object.keys(m.paid).map(x=>row(x+(r.reveal[x]?' • '+r.reveal[x].join(' '):''),pts(m.awards[x]||0))).join('')+row('Admin',pts(m.admin))+(m.reason==='Last standing'&&m.winners.includes(u)&&!r.reveal[u]?btn('Reveal my cards','reveal'):''))
  }
  t+=seats(r)
  if(r.mode==='Team Up'){
   t+=panel('Partners • '+[r.seats[0],r.seats[2]].join(' & ')+' vs '+[r.seats[1],r.seats[3]].join(' & ')+(host&&r.seats.length===4?acts(...r.seats.slice(1).map(x=>btn('Pair '+x,'partner',x))):''))
  }
  if(r.phase==='pick')t+=r.turn===u?panel('Choose variant & shuffle'+acts(...variants.map(x=>btn(x,'deal',x,x===r.mode?'gold':'')))):panel(r.dealer+' choosing variant…')
  else t+=acts(btn(r.ready.includes(u)?'Cancel ready':tr('Ready','तैयार'),'ready',null,'green'),host?btn(tr('Start','शुरू करें'),'start',null,'gold'):'')
 }
 if(r.vote)t+=panel('Next boot '+pts(r.vote.fee)+' • '+r.vote.yes.length+' agree'+acts(btn('Agree','yes'),btn('Reject','no')))
 if(r.phase==='play'||r.phase==='result')t+=btn('Fair play • Export proof','proof',null,'wide')
 t+=panel(list(r.log.slice(-3))+acts(btn('Mic '+(stream?'off':'on'),'mic'),r.mode==='Team Up'&&r.phase==='play'?btn('Team mic','team'):'',btn('Exit','leave',null,'red')))
 t+=acts(!l&&r.phase!=='pick'?btn(r.sit.includes(u)?'Sit in':'Sit out','sit'):'',!l&&host&&r.phase!=='pick'?btn('Boot vote','boot'):'',btn('Invite','invite'))
 return t+panel(list(r.chat)+'<input id="msg" maxlength="120" placeholder="Message">'+btn('Send','chat'))
}
function draw(){
 let s=state,u=s.me
 $('language').textContent=hi?'EN':'हिंदी'
 let focus=document.activeElement?.id,cache={}
 root.querySelectorAll('input,select').forEach(x=>cache[x.id]=x.value)
 if(s.temp){root.innerHTML=panel('Change temporary password • 10+ characters<input type="password" id="newpass">'+btn('Save','password'));return}
 if(s.room)creating=''
 root.innerHTML='<div class="row"><b>◉ '+u+'</b><span class="coin">◆ '+pts(s.bal)+' pts'+(s.locked?' • '+pts(s.locked)+' in play':'')+'</span></div>'+(s.maintenance?'Maintenance':'')+(s.room?table(s.room,u):page()+'<nav>'+go('Home','होम')+go('Friends','दोस्त')+go('Wallet','अंक')+go('Ranking','रैंक')+go('Profile','प्रोफ़ाइल')+'</nav>')
 for(let [k,v] of Object.entries(cache))if($(k))$(k).value=v
 if($('mode')){
  $('mode').onchange=()=>{ $('size').disabled=$('mode').value==='Team Up';if($('size').disabled)$('size').value=4 }
  $('mode').onchange()
 }
 if(focus&&$(focus))$(focus).focus()
 if(hi){
  const translations={'Ready':'तैयार','Exit':'बाहर','Start':'शुरू करें','Send':'भेजें','Back':'वापस','Pack':'पैक','Show':'शो','Invite':'बुलाएँ','Accept':'स्वीकार','Reject':'मना करें','Logout':'लॉग आउट','Password':'पासवर्ड','Agree':'सहमत','Sit out':'अगला राउंड छोड़ें','Sit in':'फिर खेलें','Boot vote':'बूट बदलें','Add friend':'दोस्त जोड़ें','Reveal my cards':'मेरे पत्ते दिखाएँ','Team mic':'टीम माइक','Cancel ready':'तैयारी रद्द करें','Admin':'एडमिन','Mic on':'माइक चालू करें','Mic off':'माइक बंद करें'}
  root.querySelectorAll('button').forEach(b=>{if(translations[b.textContent])b.textContent=translations[b.textContent]})
 }
 clock()
}
function clock(){if(state?.room&&$("clock"))$("clock").textContent=state.room.deadline?Math.max(0,Math.ceil(state.room.deadline-Date.now()/1000+skew))+'s':''}
setInterval(clock,300)
root.onclick=e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 let a=b.dataset.a,v=JSON.parse(b.dataset.v)
 if(a==='tab'){tab=v;creating='';return draw()}
 if(a==='new'){creating=v;return draw()}
 if(a==='period'){period=v;return draw()}
 if(a==='proof')return proof()
 if(a==='copy')return navigator.clipboard.writeText(state.room.id).then(()=>toast('Copied'))
 if(a==='mic'||a==='team')return voice(a==='team')
 if(['leave','pack'].includes(a)&&!confirm(a==='pack'?'Pack this hand?':'Exit room? Exit rules apply.'))return
 if(a==='create')v=[creating,$('mode')?.value||'Classic',$('size').value,$('fee').value]
 if(a==='join')return send('preview',$('code').value.trim())
 if(a==='chat'){v=$('msg').value.trim();$('msg').value='';if(!v)return}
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
