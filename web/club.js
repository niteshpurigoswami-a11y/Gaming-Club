
const $=id=>document.getElementById(id), root=$('root')
let adminSearch='',state,ws,pendingAction=null,animateUntil=0,tab='Home',hi=localStorage.hi==='1',muted=false,skew=0,timer,connected=false,period=0,creating=''
const tr=(en,h)=>hi?h:en,pts=n=>Number((n/100).toFixed(2)).toLocaleString('en-IN')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(title,a,v=null,cls='')=>'<button class="'+cls+'" data-a="'+a+'" data-v="'+esc(JSON.stringify(v))+'">'+esc(title)+'</button>'
const icons={Home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',Friends:'M8 12a4 4 0 1 1 0-8a4 4 0 1 1 0 8M1 21q0-7 7-7t7 7M16 5q7 3 0 7M17 15q5 0 5 6',Wallet:'M20 8H5Q2 8 3 5L18 2V8M3 6V20H21V8M21 12H15V16H21',Ranking:'M7 4H17V10Q17 16 12 16T7 10ZM7 6H3Q3 12 7 12M17 6H21Q21 12 17 12M12 16V20M8 21H16',Profile:'M12 12a5 5 0 1 1 0-10a5 5 0 1 1 0 10M3 22q0-8 9-8t9 8Z'}
const go=(name,h)=>btn(tr(name,h),'tab',name,tab===name?'sel':'').replace('>'+tr(name,h),'><svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'+tr(name,h))
const panel=s=>'<div class="box">'+s+'</div>'
const row=(a,b)=>'<div class="row note"><span>'+a+'</span><b>'+b+'</b></div>'
const acts=(...s)=>'<div class="actions">'+s.join('')+'</div>'
const list=arr=>arr.map(x=>'<div class="note">'+esc(x)+'</div>').join('')
function toast(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3400)}
function send(a,v,fee){
 if(ws?.readyState!==1)return toast('Reconnecting…')
 const gameAction=['roll','move','see','call','side','show','pack','all','accept','reject','deal','chooseJoker','tip'].includes(a)
 if(gameAction&&(pendingAction||Date.now()<animateUntil))return
 if(gameAction)pendingAction={rev:state.room?.rev,id:state.room?.id}
 ws.send(JSON.stringify({a,v,fee,id:state.room?.id,rev:state.room?.rev}))
}
function audio(name){if(!muted)new Audio('/'+name+'.mp3').play().catch(()=>{})}
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'×':'♫'}
$('language').onclick=()=>{hi=!hi;localStorage.hi=hi?'1':'0';state?draw():login()}
function login(){
 if(document.body)document.body.className='sign';sheet='';state=null;tab='Home'
 root.innerHTML='<div class="hero"><div class="crest">♛</div><h1>Gaming Club</h1><p>LUDO &nbsp; • &nbsp; TEEN PATTI</p><br><form id="login">'+tr('Member ID','सदस्य का नाम')+'<input required autocomplete="username" id="user" autocapitalize="off">'+tr('Password','पासवर्ड')+'<input required type="password" autocomplete="current-password" id="pass"><button type="button" class="note" data-a="togglePassword" data-v="null">Show</button><button class="wide gold">'+tr('Sign in','लॉग इन')+'</button></form><br><small>Invite only · Ask your club admin for access</small></div>'
 $('login').onsubmit=async e=>{
  e.preventDefault()
  let res=await fetch('/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({u:$('user').value,p:$('pass').value})})
  if(res.ok)connect();else toast('Check login or retry later')
 }
}
let reconnectTimer,loggingOut=false
function endSession(){
 clearTimeout(reconnectTimer);clearTimeout(timer)
 $('toast').hidden=true
 connected=false;pendingAction=null;animateUntil=0
 stopVoice();oldRoom=null;creating='';inviteCode='';joinInfo=null;adminSearch=''
 const old=ws;ws=null
 if(old&&old.readyState<2)old.close()
 login()
}
async function logout(){
 if(loggingOut)return
 loggingOut=true;clearTimeout(reconnectTimer)
 try{
  const res=await fetch('/logout',{method:'POST',cache:'no-store',credentials:'same-origin'})
  if(!res.ok)throw Error('logout')
  endSession()
 }catch(e){
  toast(tr('Logout failed. Please retry.','लॉग आउट नहीं हुआ। फिर कोशिश करें।'))
  if(!ws||ws.readyState>1){loggingOut=false;connect()}
 }finally{loggingOut=false}
}
function connect(){
 clearTimeout(reconnectTimer)
 if(loggingOut)return
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
 const socket=ws
 ws.onmessage=e=>{
  if(ws!==socket||loggingOut)return
  let d=JSON.parse(e.data)
  if(d.preview){joinInfo=d.preview;sheet="join";draw();return}
  if(d.error){pendingAction=null;return toast(d.error)}
  if(d.notice)return alert(d.notice)
  if(d.signal)return receive(...d.signal)
  if(pendingAction&&(d.room?.id!==pendingAction.id||d.room?.rev!==pendingAction.rev))pendingAction=null
  if(d.room?.id!==state?.room?.id)animateUntil=0
  connected=true
  if(state?.room&&!d.room)stopVoice()
  if(stream&&d.room){
   if(privateTeam&&d.room.phase!=='play')stopVoice()
   for(let u in peers)if(!d.room.seats.includes(u)){peers[u].close();delete peers[u]}
  }
  if(['pick','joker'].includes(state?.room?.phase)&&d.room?.phase==='play')audio('card')
  if(state?.room?.game==='Ludo'&&d.room?.last&&d.room.proof?.length!==state.room.proof?.length)audio('roll')
  if(d.room?.phase==='result'&&state?.room?.phase==='play'&&d.room.result.winners.includes(d.me))audio('win')
  if(d.room?.chat?.length&&state?.room?.id===d.room.id&&d.room.chat.slice(-1)[0]!==state.room.chat.slice(-1)[0]&&sheet!=='chat')toast(d.room.chat.slice(-1)[0])
  if(d.room?.tipEvent?.by===d.me&&d.room.tipEvent.id!==state?.room?.tipEvent?.id)toast(tr('Dealer: Thank you!','डीलर: धन्यवाद!'))
  state=d;
  if(!d.temp&&!d.room&&!inviteCode&&typeof URLSearchParams!=='undefined'){
   const code=new URLSearchParams(location.search).get('join')
   if(/^[0-9A-F]{8}$/i.test(code||'')){inviteCode=code;sheet='join';history.replaceState({},'',location.pathname)}
  }
  skew=Date.now()/1000-d.now;draw()
 }
 ws.onclose=async e=>{
  if(ws!==socket||loggingOut)return
  pendingAction=null;animateUntil=0;stopVoice()
  if(e.code===4001||(!state&&!connected))return endSession()
  connected=false
  // A failed handshake cannot carry a close reason; check the session explicitly.
  try{
   const res=await fetch('/session',{cache:'no-store',credentials:'same-origin'})
   if(ws!==socket||loggingOut)return
   if(res.status===401)return endSession()
  }catch(e){}
  if(ws!==socket||loggingOut)return
  toast(tr('Reconnecting…','दोबारा जुड़ रहे हैं…'))
  reconnectTimer=setTimeout(connect,1200)
 }
}

const modes=['Classic','Team Up'],variants=['Classic','Muflis','AK47','Low Joker','High Joker','2 Card','Choice Joker']
let sheet='',pick='Classic',count=2,entry=50,oldRoom=null,inviteCode='',joinInfo=null
const title=(a,b)=>'<div class="row">'+btn('‹','back')+'<h2>'+tr(a,b)+'</h2><span></span></div>'
const identity=u=>portrait(avIndex(u))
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
    '<input id="fee" inputmode="decimal" type="number" required step=".01" min="'+(l?50:20)+'" value="'+entry+'">'+
    acts(...(l?[50,100,200,500]:[20,50,100,200]).map(n=>btn(n,'entry',n,entry===n?'sel':'')))+btn(tr('Create room','रूम बनाएँ'),'create',null,'wide gold big'))
 }
 return '<div class="welcome"><span>✦ &nbsp; GAMING CLUB &nbsp; ✦</span><h1>'+tr('Choose a game','गेम चुनें')+'</h1></div>'+
 '<div class="tiles">'+['Ludo','Teen Patti'].map((g,i)=>'<button class="tile" data-a="new" data-v="'+esc(JSON.stringify(g))+'">'+art(!i)+'<strong>'+g+'</strong><small>'+(i?'2–8':'2–4')+' '+tr('players','खिलाड़ी')+'</small><b>'+tr('Create room','रूम बनाएँ')+' ▶</b></button>').join('')+'</div>'+
 btn(tr('Join with code','कोड से जुड़ें')+'  ↗','sheet','join','wide violet big')+
 '<div class="center footnote">'+tr('Invite only  ·  Free play','सिर्फ़ दोस्तों के साथ  ·  मुफ़्त खेलें')+'</div>'+
 (state.history.length?'<div class="recent">'+row(tr('Last match','पिछला मैच')+' • '+state.history.slice(-1)[0].game,btn(tr('Results','नतीजे'),'sheet','history'))+'</div>':'')
}
function sheetUI(r){
 if(!sheet)return ''
 const u=state.me,s=state
 let content=''
 if(sheet==='join')content=joinInfo?panel('<h2>'+joinInfo[1]+' • '+esc(joinInfo[2])+'</h2>'+row('Room',esc(joinInfo[0]))+row('Seats',joinInfo[4])+row('Per player',pts(joinInfo[3])+' pts')+btn(tr('Join now','जुड़ें'),'confirmed',null,'gold wide')):'<label>'+tr('Enter room code','रूम कोड डालें')+'</label><input id="code" maxlength="8" value="'+esc(inviteCode)+'" placeholder="Room code">'+btn(tr('Join room','रूम में जुड़ें'),'join',null,'gold wide')
 if(sheet==='history')content=s.history.slice().reverse().map(m=>'<details class="historyHand"><summary>'+m.game+' • '+esc(m.mode)+' · '+pts((m.awards[u]||0)-m.paid[u])+' pts</summary>'+explainResult(m,m.evaluation||{},m.comparison||{})+handReview(m.evaluation||{},m.winners||[],m.comparison?.eligible||[])+'</details>').join('')
 if(sheet==='chat')content=list(r.chat)+'<input id="msg" maxlength="120" placeholder="Message">'+acts(...['👏','😄','👍','🔥'].map(x=>btn(x,'chat',x)),btn('Send','chat',null,'gold'))
 if(sheet==='options')content=acts(btn(muted?'Sound on':'Sound off','mute'),btn('Share link','share'),btn('Invite friend','invite'),btn('Copy code','copy'),
   r.phase==='play'||r.phase==='result'?btn('Fair play receipt','proof'):'',
   r.mode==='Team Up'&&r.phase==='play'?btn('Team mic','team'):'',
   r.game!=='Ludo'&&!['pick','joker'].includes(r.phase)?btn(r.sit.includes(u)?'Sit in':'Sit out','sit'):'',
   r.game!=='Ludo'&&r.host===u&&!['pick','joker'].includes(r.phase)?btn('Change boot','boot'):'',
   btn(tr('Leave room','रूम छोड़ें'),'leave',null,'red'))+list(r.log)
 if(sheet==='tip'){
  content='<div class="tipDealer"><img src="dealer.webp" alt="Dealer"><h3>'+tr('Thank your dealer','डीलर को धन्यवाद')+'</h3><p>'+tr('Optional free points only • 100% to the club admin','वैकल्पिक फ्री पॉइंट • 100% एडमिन को')+'</p></div>'+acts(...[5,10,20,50].map(n=>btn(n+' pts','tipQuick',n,'gold')))+'<label>'+tr('Custom tip','अपनी टिप')+'</label><input id="tipAmount" type="number" min="1" max="'+state.bal/100+'" step=".01" inputmode="decimal" required placeholder="Points">'+btn(tr('Send tip','टिप दें'),'tipCustom',null,'gold wide')
 }
 if(sheet==='all'){
   const max=Math.min(Math.floor((250*r.fee-r.pot)/2),...r.active.map(x=>r.balances[x]))
   content='<h3>All in • 10%</h3><p>'+tr('Equal points from both players','दोनों खिलाड़ियों से बराबर अंक')+'</p><p>'+tr('Maximum each','प्रति खिलाड़ी अधिकतम')+' ◆ '+pts(max)+'</p><input type="number" required min="0.01" step=".01" max="'+max/100+'" inputmode="decimal" id="each" placeholder="Points">'+btn(tr('Send offer','ऑफ़र भेजें'),'offer',null,'gold wide')
 }
 return '<div class="shade"><section class="drawer"><div class="row"><h2>'+sheet.toUpperCase()+'</h2>'+btn('×','close')+'</div>'+content+'</section></div>'
}

function admin(){
 let a=state.admin
 const playerRows=Object.entries(a.users).filter(([u])=>u.toLowerCase().includes(adminSearch.toLowerCase()))
 const overview='<div class="adminStats">'+[['Players',Math.max(0,Object.keys(a.users).length-1)],['Online',state.online?.length||0],['Live tables',a.rooms.length],['Games (24h)',a.gamesToday||0],['Total free points',pts(a.totalPoints||0)],['Club deductions',pts(a.commission)]].map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'

 return panel('<h2>Club control</h2>'+overview+esc(a.report)+row('Game commission',pts(a.commission))+row('Dealer tips received',pts(a.dealerTips||0))+row('Ludo deductions',pts(a.commissionByGame?.Ludo||0))+row('Teen Patti deductions',pts(a.commissionByGame?.['Teen Patti']||0))+acts(btn(state.maintenance?'Resume':'Maintenance','admin',['pause']),btn('New member','useradd'),btn('Reverse ID','reverse')))+
 panel('<h3>Dealer tips history</h3>'+((a.tipHistory||[]).slice().reverse().map(t=>row(esc(t.u)+' · '+new Date(t.at*1000).toLocaleString(),pts(t.n))).join('')||'<small>No tips yet</small>'))+
 panel('<h3>Requests</h3>'+Object.entries(a.requests).map(([k,q])=>q.user+' • '+(q.tg?'Join':pts(q.n)+' pts')+acts(btn('Approve','admin',['approve',[k,null]],'green'),!q.tg?btn('Edit','edit',k):'',btn('Reject','admin',['reject',[k,null]],'red'))).join(''))+
 panel('Review flags'+list(a.reviews||[]))+panel('Live rooms'+a.rooms.map(([id,g,p,n])=>row(id+' '+g+' '+p+' • '+n,p==='play'?btn('Refund','admin',['refund',id]):'')).join(''))+
 panel('<h3>Players</h3><input id="adminSearch" autocomplete="off" placeholder="Search member ID" value="'+esc(adminSearch)+'">'+btn('Clear search','clearSearch')+'<div id="adminPlayers">'+adminPlayerRows(playerRows,a)+'</div>')+panel('<h3>Audit log</h3>'+list(a.audit.slice().reverse()))
}
function adminPlayerRows(rows,a){
 return rows.map(([u,[b,locked]])=>'<div class="adminPlayer"><div class="row"><b>'+esc(u)+'</b><span>'+pts(b)+' pts</span></div><small>'+esc(locked?'Blocked':a.playerStatus?.[u]||'Offline')+'</small>'+acts(btn('Add','credit',u,'green'),btn('Less','debit',u,'red'),btn('Reset','admin',['reset',u]),u==='admin'?'':btn(locked?'Enable':'Block','admin',['block',u])+btn('Logout','admin',['forceLogout',u]))+'</div>').join('')||'<small>No matching member ID</small>'
}
function page(){
 const s=state
 if(tab==='Admin')return admin()
 if(tab==='Friends')return panel(btn(tr('Add friend','दोस्त जोड़ें'),'friend',null,'wide')+s.incoming.map(u=>row(u,btn('Accept','friend',u))).join('')+s.friends.map(u=>row(u,s.online.includes(u)?'● Online':'Offline')).join(''))
 if(tab==='Wallet')return panel(btn(tr('Request free points','फ्री पॉइंट माँगें'),'request',null,'gold wide')+Object.values(s.requests).map(q=>row('Pending',pts(q.n))).join('')+s.ledger.slice().reverse().map(x=>row(x.why+'<br><small>'+new Date(x.at*1000).toLocaleDateString()+' • '+x.id+'</small>',pts(x.delta))).join(''))
 if(tab==='Ranking')return panel(acts(...['24h','7d','30d','All'].map((t,i)=>btn(t,'period',i,i===period?'gold':'')))+s.leaders[period].map(([u,n],i)=>row((i+1)+'. '+u,n+' wins')).join(''))
 if(tab==='Profile')return panel('<h3>'+tr('Pick your avatar','अपना अवतार चुनें')+'</h3><div class="portraits">'+Array.from({length:9},(_,i)=>'<button class="'+(avIndex(s.me)===i?'selected':'')+'" aria-label="Avatar '+(i+1)+'" data-a="avatar" data-v="'+i+'">'+portrait(i)+'</button>').join('')+'</div>'+acts(btn('Password','password'),btn('Logout','logout'),s.admin?btn('Admin','tab','Admin','gold'):'' )+'<p>Gaming Club • '+s.me+'</p>Free points only. No deposits, purchases, transfers or cash redemption.')
 return lobby()
}
const colors=['#ed394f','#12a754','#ffbe18','#1b76e8']
function seat(r,u,i){
 if(!u)return '<div class="vacant"></div>'
 const l=r.game==='Ludo',live=r.phase==='play',turn=r.turn===u,playing=r.players.includes(u)
 const status=live&&r.exit.includes(u)?'Left':!state.online.includes(u)?'Offline':r.sit.includes(u)&&!live?'Sit out':!live?(r.ready.includes(u)?'Ready':'Waiting'):!playing?'Next':l?(r.finished.includes(u)?'Home':r.pieces[u].filter(x=>x===56).length+'/4'):!r.active.includes(u)?'Pack':r.seen.includes(u)?'Seen':'Blind'
 return '<div class="seat '+(turn?'hot ':'')+(status==='Pack'?'fold':'')+'" style="--edge:'+(l?colors[live?r.colors[u]:i]:'#ffcc67')+'">'+identity(u)+'<div><b>'+(r.dealer===u?'♛ ':'')+(state.me===u?tr('You','आप'):u)+'</b><small>'+status+(l?'':' · '+pts(r.balances?.[u]||0))+'</small></div></div>'
}
const cardName=c=>c.replace('T','10')
const cardHTML=(c,w=false)=>'<span class="reviewCard '+(/[♥♦]/.test(c)?'redSuit ':'')+(w?'wild':'')+'">'+esc(cardName(c))+'</span>'
function explainResult(m,ev,cmp){
 const winner=m.winners?.[0],a=ev[winner],b=ev[cmp.runner]
 if(m.reason==='Last standing')return '<div class="explain">'+tr('All opponents packed. Winner’s cards stay hidden.','बाकी खिलाड़ी पैक हो गए। विजेता के पत्ते बंद हैं।')+'</div>'
 if(!winner)return '<div class="explain">'+esc(m.reason||'')+'</div>'
 let line=''
 if(cmp.type==='requester_tie')line=tr('Equal hands • Show requester loses the tie','बराबर पत्ते • शो मांगने वाला हारता है')
 else if(cmp.type==='tie')line=tr('Equal strongest ranks • shared result','बराबर रैंक • साझा जीत')
 else if(a&&b){
    const dif=a.category!==b.category?tr('category decides','श्रेणी से फैसला'):tr('higher-ranked cards decide','बड़े पत्तों से फैसला')
    line=short(winner,18)+' · '+a.category+' ('+a.resolved.map(cardName).join(' ')+') '+tr('beats','ने हराया')+' '+short(cmp.runner,18)+' · '+b.category+' ('+b.resolved.map(cardName).join(' ')+')'
    line+=' • '+(m.mode==='Muflis'?tr('Muflis: weaker rank wins','मुफलिस: कमजोर रैंक जीतती है'):dif)
 }else if(a)line=short(winner,18)+' · '+a.category+' • '+a.resolved.map(cardName).join(' ')
 else line=tr('Winner','विजेता')+' · '+winner
 return '<div class="explain">'+esc(line)+'</div>'
}
function handReview(ev,winners,eligible){
 return '<div class="handReview">'+Object.entries(ev).map(([name,e])=>'<div class="reviewHand '+(winners.includes(name)?'winning':'')+'"><div class="row"><b>'+esc(short(name,18))+'</b><small>'+esc(e.category)+' · '+(winners.includes(name)?tr('WINNER','विजेता'):eligible.includes(name)?tr('Compared','तुलना'):tr('Packed','पैक'))+'</small></div><div class="reviewCards">'+e.original.map((c,i)=>cardHTML(c,e.wild.includes(i))).join('')+'<span class="changeArrow">→</span>'+e.resolved.map((c,i)=>cardHTML(c,e.wild.includes(i))).join('')+'</div>'+(e.wild.length?'<small>'+e.wild.map(i=>esc(cardName(e.original[i])+' → '+cardName(e.resolved[i]))).join(' · ')+'</small>':'')+'</div>').join('')+'</div>'
}
function dealerPanel(r,u){
 return '<div class="dealerPanel"><img src="dealer.webp" alt="Gaming Club dealer"><div><b>Gaming Club Dealer</b><p>'+tr('Server-shuffled cards','सर्वर से कार्ड शफल')+'</p>'+(u!=='admin'&&['lobby','result'].includes(r.phase)?btn('TIP +','sheet','tip','gold'):'')+'</div></div>'
}
const variantNotes={'Classic':'Standard hand ranking','Muflis':'Weakest hand wins','AK47':'A, K, 4 and 7 wild','Low Joker':'Lowest rank wild','High Joker':'Highest rank wild','2 Card':'Automatic third joker','Choice Joker':'Choose common table joker'}
function finishPanel(r,u){
 const m=r.result, paid=Object.keys(m.paid).sort((a,b)=>(m.awards[b]||0)-(m.awards[a]||0))
 const headline=m.winners.includes(u)?tr('You won!','आप जीत गए!'):m.winners.length?tr('Winner','विजेता'):m.reason
 const net=(m.awards[u]||0)-(m.paid[u]||0)
 return '<div class="victory"><div class="laurel">✦　♛　✦</div>'+m.winners.map(identity).join('')+
 '<small>'+headline+'</small><h1>'+m.winners.join(' & ')+'</h1>'+(! (r.game==='Ludo')?explainResult(m,r.evaluation||{},r.comparison||{})+handReview(r.evaluation||{},m.winners,r.comparison?.eligible||[]):'')+
 (m.paid[u]!=null?'<b class="net">'+tr('Your change','आपके अंक')+'　'+(net>0?'+':'')+pts(net)+'</b>':'')+
 '<div class="paylist">'+paid.map(x=>'<div class="payout">'+identity(x)+'<span>'+x+(r.reveal[x]?'<small>'+r.reveal[x].map(c=>'<em class="'+(/[♥♦]/.test(c)?'heart':'')+'">'+c.replace('T','10')+'</em>').join('')+'</small>':'')+'</span><b>◆ '+pts(m.awards[x]||0)+'</b></div>').join('')+row(tr('Club','क्लब'),pts(m.admin))+'</div>'+
 (m.reason==='Last standing'?'<p>'+tr('Everyone’s cards are open except the winner.','विजेता के अलावा सभी के पत्ते खुले हैं।')+'</p>':'')+
 (r.deadline?'<p>'+tr('Next hand','अगला राउंड')+' · <span id="nextTime"></span></p>':'')+'</div>'
}
function table(r,u){
 const l=r.game==='Ludo',host=r.host===u,playing=r.phase==='play'
 let out='<div class="toolbar">'+btn('☰','sheet','options')+btn(r.id+' ⧉','copy',null,'roomcode')+btn(stream?'Mute':'Mic','mic')+btn('✉','sheet','chat')+'</div>'+
 '<div class="matchline"><b>'+r.mode+(r.jokerRank?' • ★ '+cardName(r.jokerRank):'')+'</b><span>◆ '+pts(r.fee)+'</span><span>'+r.seats.length+'/'+r.n+'</span><b id="clock"></b></div>'
 if(r.vote)out+=acts(btn('✓ Boot '+pts(r.vote.fee)+' ('+r.vote.yes.length+')','yes'),btn('Reject','no'))
 if(playing)return out+'<section class="stage">'+(l?playLudo(r,u):playCards(r,u))+'</section>'
 if(r.phase==='result'&&!l&&r.deadline)return out+'<section class="stage resultStage">'+playCards(r,u)+'</section>'+explainResult(r.result,r.evaluation||{},r.comparison||{})+'<details class="matchResult"><summary>'+tr('View every hand & reward','सभी पत्ते और इनाम देखें')+'</summary>'+finishPanel(r,u)+'</details>'
 if(r.phase==='result')out+=(!l?dealerPanel(r,u):'')+finishPanel(r,u)
 if(r.phase==='pick')return out+dealerPanel(r,u)+panel('<h2>♛ '+esc(short(r.dealer,18))+'</h2>'+(r.turn===u?tr('Choose variant & shuffle','वेरिएंट चुनें और शफल करें')+'<div class="variantGrid">'+variants.map(x=>'<div>'+btn(x,'deal',x,x===r.mode?'gold':'')+'<small>'+variantNotes[x]+'</small></div>').join('')+'</div>':tr('Waiting for the winner to choose…','विजेता की पसंद का इंतज़ार…'))+list(r.log))
 if(r.phase==='joker')return out+dealerPanel(r,u)+panel('<div class="jokerChoice"><h2>'+tr('Choice Joker','चॉइस जोकर')+'</h2><p>'+tr('Random card','रैंडम पत्ता')+'</p>'+cardHTML(r.jokerCard)+'<p>'+esc(short(r.turn,18))+' • '+tr('Choose table joker','टेबल जोकर चुनें')+'</p><div class="jokerOptions">'+r.jokerOptions.map(x=>r.turn===u?btn(cardName(x),'chooseJoker',x,'gold'):cardHTML(x)).join('')+'</div><p>'+tr('The chosen rank is wild for everyone.','चुने गए रैंक के सभी पत्ते जोकर होंगे।')+'</p></div>')
 if(r.phase==='lobby'&&!l)out+=dealerPanel(r,u)
 if(r.phase==='lobby')out+='<h1 class="center">'+r.game+'</h1>'+btn(tr('Invite friends','दोस्तों को बुलाएँ')+' ↗','share',null,'wide violet')
 out+='<div class="seats">'+r.seats.map((x,i)=>seat(r,x,i)).join('')+(r.phase==='lobby'?Array.from({length:r.n-r.seats.length},()=>btn('＋ '+tr('Invite','बुलाएँ'),'share',null,'emptySeat')).join(''):'')+'</div>'
 if(r.mode==='Team Up')out+=panel('A • '+[r.seats[0],r.seats[2]].join(' & ')+' / B • '+[r.seats[1],r.seats[3]].join(' & ')+(host&&r.seats.length===4?acts(...r.seats.slice(1).map(x=>btn('Pair '+x,'partner',x))):''))
 const ready=r.ready.includes(u),canStart=(l?r.seats.length===r.n:r.seats.length-r.sit.length>=2)&&r.seats.every(x=>r.ready.includes(x)||r.sit.includes(x))
 out+=acts(btn(ready?'✓ Ready':tr('Ready','तैयार'),'ready',null,ready?'':'green big'),host&&canStart?btn(tr('Start','शुरू करें'),'start',null,'gold big'):'',!l?btn(r.sit.includes(u)?'Sit in':'Sit out','sit'):'')
 if(!canStart&&r.phase==='lobby')out+='<p class="center">'+tr('Everyone taps Ready before the host starts','शुरू करने के लिए सभी तैयार दबाएँ')+'</p>'
 return out+panel(l?(r.mode==='Team Up'?'Partners split 95% • after an exit 90%':({2:'95 / 0',3:'60 / 35 / 0',4:'55 / 27.5 / 12.5 / 0'})[r.n]+' % by place • club 5%'):'Blind ×1 • Seen ×2 • 3 blinds • cap ×250 • Club 5% • All in 10%')
}
root.oninput=e=>{if(e.target.id==='fee')entry=Number(e.target.value)||0
 if(e.target.id==='adminSearch'){adminSearch=e.target.value;const a=state.admin;$('adminPlayers').innerHTML=adminPlayerRows(Object.entries(a.users).filter(([u])=>u.toLowerCase().includes(adminSearch.toLowerCase())),a)}
}
function draw(){
 const s=state,u=s.me,r=s.room
 if(document.activeElement?.id==='fee'&&creating)entry=Number($('fee').value)||0
 if(sheet&&['join','history'].includes(sheet)&&r)sheet=''
 if(!r&&!['join','history'].includes(sheet))sheet=''
 if(sheet==='tip'&&(!r||!['result','lobby'].includes(r.phase)))sheet=''
 if(sheet==='all'&&(!r||r.turn!==u||r.phase!=='play'||r.offer||r.active?.length!==2))sheet=''
 if(sheet==='options'&&r?.phase!==oldRoom?.phase)sheet=''
 if(r){creating='';if(oldRoom?.id!==r.id)tab='Home'}
 $('language').textContent=hi?'EN':'हिंदी'
 const focus=document.activeElement?.id,cache={}
 root.querySelectorAll('input').forEach(x=>{if(x.id!=='fee')cache[x.id]=x.value})
 if(document.body)document.body.className=(r?'inRoom ':'')+((r?.game||creating)==='Teen Patti'?'casino ':'')+(r?.phase==='play'?'playing':r?.phase==='result'&&r.game==='Teen Patti'?'showdown':'')
 if(s.temp){root.innerHTML=panel('Change temporary password • 10+ characters<input type="password" id="newpass">'+btn('Save','password'));return}
 const me='<div class="identity">'+identity(u)+'<b>'+u+'<small>● '+tr('Online','ऑनलाइन')+'</small></b>'+btn('◆ '+pts(s.bal),'tab','Wallet','coin')+'</div>'
 const nav='<nav>'+go('Home','होम')+go('Friends','दोस्त')+go('Wallet','अंक')+go('Ranking','रैंक')+go('Profile','प्रोफ़ाइल')+'</nav>'
 const pos={}
 root.querySelectorAll('[data-piece]').forEach(x=>pos[x.dataset.piece]={rect:x.getBoundingClientRect(),k:Number(x.dataset.step)})
 root.innerHTML=(s.maintenance?'Maintenance':'')+(r?table(r,u):me+(tab==='Home'?'':title(tab,({Friends:'दोस्त',Wallet:'अंक',Ranking:'रैंक',Profile:'प्रोफ़ाइल',Admin:'एडमिन'})[tab]))+page()+(creating?'':nav))+sheetUI(r)
 if(r?.game==='Teen Patti'&&r.phase==='result'&&oldRoom?.phase==='play')root.classList?.add('justResult');else root.classList?.remove('justResult')
 if(r?.game==='Teen Patti'&&r.phase==='play'&&(oldRoom?.phase!=='play'||oldRoom?.hand?.length!==r.hand.length))root.classList?.add('dealing');else root.classList?.remove('dealing')
 if(r?.phase==='play'&&r.game==='Teen Patti'&&oldRoom?.phase==='play'&&r.pot>oldRoom.pot){
   const chips=$('potChips')
   chips?.classList?.add('dropchips')
   const who=r.players.find(x=>r.paid[x]>oldRoom.paid[x])
   const seat=Array.from(root.querySelectorAll('[data-seat]')).find(x=>x.dataset.seat===who)
   if(seat&&chips&&chips.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
     const {e,f}=seat.transform.baseVal.getItem(0).matrix
     const origin=chips.transform.baseVal.getItem(0).matrix
     chips.classList.remove('dropchips')
     const flying=chips.cloneNode(true)
     flying.removeAttribute('id')
     chips.after(flying)
     const a=flying.animate([{translate:(e-origin.e)+'px '+(f-origin.f)+'px',opacity:.95},{translate:'0px 0px',opacity:0}],{duration:380,easing:'ease-out'})
     a.onfinish=()=>flying.remove()
   }
 }
 if(r?.game==='Teen Patti'&&r.phase==='result'&&oldRoom?.phase==='play'&&typeof window!=='undefined'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  const chips=$('potChips')
  if(chips?.animate)for(const seat of root.querySelectorAll('[data-seat]')){
   if(!r.result.winners.includes(seat.dataset.seat))continue
   const origin=chips.transform.baseVal.getItem(0).matrix, dest=seat.transform.baseVal.getItem(0).matrix
   const flying=chips.cloneNode(true);flying.removeAttribute('id');chips.after(flying)
   const a=flying.animate([{translate:'0px 0px',opacity:1,scale:1},{translate:(dest.e-origin.e)+'px '+(dest.f-origin.f)+'px',opacity:0,scale:.6}],{delay:560,duration:600,easing:'ease-in',fill:'both'})
   a.onfinish=()=>flying.remove()
  }
 }
 if(r?.phase==='play'&&r.game==='Ludo'&&oldRoom?.phase==='play'&&oldRoom.id===r.id){
  const rolled=r.proof.length!==oldRoom.proof?.length
  if(rolled){
    $('die')?.classList?.add('tumble')
    if(typeof window!=='undefined'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)animateUntil=Math.max(animateUntil,Date.now()+320)
  }
  root.querySelectorAll('[data-piece]').forEach(x=>{
   const prev=pos[x.dataset.piece],a=prev?.rect,b=x.getBoundingClientRect()
   if(a&&x.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&(a.x!==b.x||a.y!==b.y)){
    const ratio=x.getScreenCTM()?.a||1,dx=(a.x-b.x)/ratio,dy=(a.y-b.y)/ratio
    const k=Number(x.dataset.step),i=Number(x.dataset.color)
    const stops=[[dx,dy]]
    if(prev.k>=0&&k>prev.k&&k-prev.k<=6){
      const [endX,endY]=cell(i,k)
      for(let j=prev.k+1;j<k;j++){
        const [cx,cy]=cell(i,j)
        stops.push([(cx-endX)*24,(cy-endY)*24])
      }
    }
    stops.push([0,0])
    const frames=[]
    for(let j=1;j<stops.length;j++){
      const [ax,ay]=stops[j-1],[bx,by]=stops[j]
      frames.push({translate:ax+'px '+ay+'px'},{translate:(ax+bx)/2+'px '+((ay+by)/2-6)+'px'})
    }
    frames.push({translate:'0px 0px'})
    const delay=rolled?310:0,duration=Math.max(200,(stops.length-1)*105)
    animateUntil=Math.max(animateUntil,Date.now()+delay+duration)
    x.firstElementChild.animate(frames,{delay,fill:'backwards',duration,easing:'ease-in-out'})
   }
  })
 }
 oldRoom=r
 for(let [k,v] of Object.entries(cache))if($(k))$(k).value=v
 if(focus&&$(focus))$(focus).focus()
 if(hi){
  const labels={'Start':'शुरू करें','Exit':'बाहर','Send':'भेजें','Back':'वापस','Pack':'पैक','Show':'शो','Invite':'बुलाएँ','Accept':'स्वीकार','Reject':'मना करें','Logout':'लॉग आउट','Password':'पासवर्ड','Agree':'सहमत','Sit out':'अगला राउंड छोड़ें','Sit in':'फिर खेलें','Admin':'एडमिन','Team mic':'टीम माइक','Share link':'लिंक भेजें','Copy code':'कोड कॉपी करें','Invite friend':'दोस्त को बुलाएँ','Change boot':'बूट बदलें','Mic':'माइक','Mute':'म्यूट'}
  root.querySelectorAll('button').forEach(b=>{if(labels[b.textContent])b.textContent=labels[b.textContent]})
 }
 clock()
}

function clock(){
 if(!state?.room||!$('clock'))return
 const left=Math.max(0,state.room.deadline-Date.now()/1000+skew)
 $('clock').textContent=state.room.deadline?Math.ceil(left)+'s':''
 if($('nextTime'))$('nextTime').textContent=Math.ceil(left)+'s'
 if($('clock').classList)$('clock').classList.toggle('urgent',!!state.room.deadline&&left<=5)
 if(state.room.phase==='play')tickRing(left)
}
setInterval(clock,300)
root.onkeydown=e=>{
 if(e.target.tagName==='input'&&e.key==='Enter'){
  const a={msg:'chat',code:'join',fee:'create',each:'offer',newpass:'password'}[e.target.id]
  if(a){e.preventDefault();root.querySelector('[data-a="'+a+'"]')?.click()}
 }
 if(['Enter',' '].includes(e.key)&&e.target.getAttribute('role')==='button'){
  e.preventDefault();root.onclick(e)
 }
}
root.onclick=e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 let a=b.dataset.a,v=JSON.parse(b.dataset.v)
 if(a==='logout')return logout()
 if(a==='clearSearch'){adminSearch='';return draw()}
 if(a==='credit'||a==='debit'){const n=prompt(a==='credit'?'Add free points (min 100)':'Less available points');if(!n||!Number.isFinite(Number(n))||Number(n)<=0)return;if(!confirm((a==='credit'?'Add ':'Less ')+n+' points '+(a==='credit'?'to ':'from ')+v+'?'))return;return send('admin',['adjust',[v,(a==='debit'?'-':'')+n]])}
 if(a==='togglePassword'){const p=$('pass');if(p){p.type=p.type==='password'?'text':'password';b.textContent=p.type==='password'?'Show':'Hide'}return}
 if(a==='avatar')return send(a,v)
 if(a==='create'&&!$('fee').checkValidity())return $('fee').reportValidity()
 if(a==='tab'){tab=v;creating='';return draw()}
 if(a==='new'){creating=v;pick='Classic';count=v==='Ludo'?2:8;entry=v==='Ludo'?50:20;return draw()}
 if(a==='sheet'){sheet=v;joinInfo=null;return draw()}
 if(a==='close'){sheet='';return draw()}
 if(a==='back'){creating='';tab='Home';return draw()}
 if(a==='entry'){entry=v;return draw()}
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
 if(a==='tipQuick'||a==='tipCustom'){
   if(a==='tipCustom'){if(!$('tipAmount').checkValidity())return $('tipAmount').reportValidity();v=$('tipAmount').value}
   if(!confirm('Send '+v+' free points to the dealer?'))return
   sheet='';send('tip',v);return draw()
 }
 if(a==='offer'){if(!$('each').checkValidity())return $('each').reportValidity();v=$('each').value;sheet='';send('all',v);return draw()}
 if(a==='period'){period=v;return draw()}
 if(a==='proof')return proof()
 if(a==='copy')return navigator.clipboard.writeText(state.room.id).then(()=>toast('Copied')).catch(()=>prompt('Room code',state.room.id))
 if(a==='mute'){ $('sound').click();return draw() }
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
if(typeof window!=='undefined')window.matchMedia?.('(orientation: landscape)').addEventListener?.('change',()=>{if(state?.room?.game==='Teen Patti')draw()})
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
