// Shared vector renderer. Gameplay decisions are always provided by the server.
const portraits='faces.jpg'
const avIndex=u=>state?.avatars?.[u]??[...u].reduce((n,c)=>(n*31+c.charCodeAt(0))%9,1)
const portrait=i=>'<i class="face" style="background-position:'+((i%3)*50)+'% '+(Math.floor(i/3)*50)+'%"></i>'
const ink=['#e6203f','#00ac65','#ffaa00','#1577f8'],light=['#ff7581','#54f3ae','#fff382','#6acbff'],deep=['#880c30','#00613b','#be4b00','#102394']
const paint=(id,a,b,c)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".49" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
const rnd=(x,y,w,h,rad,fill,stroke='none',sw=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
const dot=(x,y,r,f,s='none',sw=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`
const txt=(x,y,t,size=14,color='white',weight=750)=>`<text text-anchor="middle" x="${x}" y="${y}" font-family="DejaVu Sans,sans-serif" font-weight="${weight}" font-size="${size}" fill="${color}">${esc(t)}</text>`
const group=(x,y,items,extra='')=>`<g transform="translate(${x} ${y})" ${extra}>${items}</g>`
const tap=(a,v,label)=>`role="button" tabindex="0" data-a="${a}" data-v="${esc(JSON.stringify(v))}" aria-label="${esc(label)}"`
function face(u,x,y,r,ring,active=false){
 const i=avIndex(u)
 const sprite=`<svg x="${x-r}" y="${y-r}" width="${r*2}" height="${r*2}" viewBox="0 0 100 100"><defs><clipPath id="clip${u}"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#clip${u})"><image xlink:href="${portraits}" x="${-100*(i%3)}" y="${-100*Math.floor(i/3)}" width="300" height="300"/></g></svg>`
 return dot(x,y+2,r+4,'#030b21')+dot(x,y,r+3,ring)+sprite+(active?`<circle class="turnring" cx="${x}" cy="${y}" r="${r+5}" stroke="#ffef4c" stroke-width="3" fill="none" transform="rotate(-90 ${x} ${y})"/>`:'')
}
function baseDefs(){
 return '<defs>'+paint('porcelain','#fff','#f9fbff','#e6effb')+paint('lapis','#1f55a1','#0d2762','#071533')+paint('obsidian','#3c2141','#200f25','#0e0919')+paint('goldmetal','#fff9ca','#ffce50','#965018')+paint('navy','#374a98','#1a2c6c','#080f39')+paint('white','#fff','#fff','#c4d6ec')+paint('lime','#b4ff61','#2dc84c','#008038')+
 ink.map((c,i)=>paint('house'+i,light[i],c,deep[i])+`<radialGradient id="pawn${i}" cx="32%" cy="22%" r="83%"><stop stop-color="#fff"/><stop offset=".22" stop-color="${light[i]}"/><stop offset=".53" stop-color="${c}"/><stop offset="1" stop-color="${deep[i]}"/></radialGradient>`).join('')+'</defs>'
}
const svgStart=(h,cls,w=390)=>`<svg class="arena ${cls}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" font-family="Arial,sans-serif">${baseDefs()}`
const short=(u,n=10)=>u===state.me?tr('You','आप'):u.length>n?u.slice(0,n-1)+'…':u
function die(n,current){
 const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n||0]
 return '<g '+(current?'id="die"':'')+'>'+rnd(-25,-21,50,50,11,'#7389b1')+rnd(-25,-26,50,50,11,'url(#white)','#fff',2)+(!n?txt(0,8,'–',26,'#526990'):'')+pips.map(i=>dot((i%3-1)*14,(Math.floor(i/3)-1)*14-1,4.6,n===1?'#eb1434':'#111637')).join('')+'</g>'
}
const rotate=([x,y],n)=>{for(let i=0;i<n;i++) [x,y]=[14-y,x];return [x,y]}
const base=[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]]
const pathCells=ink.flatMap((_,i)=>base.map(p=>rotate(p,i)))
const cell=(i,k)=>k<=50?pathCells[(13*i+k)%52]:rotate([k-50,7],i)
function pawn(i,j,on){
 const gloss='url(#pawn'+i+')'
 return `<ellipse cy="10" rx="11.7" ry="4.8" fill="#0c113655"/>`+(on?'<circle class="halo" cy="0" r="13" fill="#ffffff77" stroke="#f6ff32" stroke-width="3"/>':'')+
 `<ellipse cy="7" rx="11" ry="5" fill="${deep[i]}"/><ellipse cy="5.5" rx="11" ry="5" fill="${gloss}"/><path d="M-4 -5 Q-3 2 -9 6 Q0 11 9 6 Q3 2 4 -5Z" fill="${gloss}"/>`+
 dot(0,-6,7.6,gloss,deep[i],.7)+dot(-2.8,-9,1.5,'white')+(on?dot(0,-5,6,deep[i])+txt(0,-1,j+1,10):'')+dot(0,0,13,'transparent')
}
const boardTurn=(r,u)=>(3-(r.colors[u]??3)+4)%4
function board3(r,u){
 const turn=boardTurn(r,u)
 let out=rnd(-8,-3,376,377,16,'#02091e')+rnd(-8,-8,376,377,16,'url(#navy)','#83a9db',2)+rnd(-4,-4,368,368,13,'#172b50','#bdd0ee',1.3)+rnd(0,0,360,360,9,'white')
 for(let i=0;i<4;i++){
  let lane=''
  base.forEach(([x,y],j)=>{
    lane+=rnd(x*24,y*24,24,24,1,j===0?ink[i]:'url(#porcelain)','#77859a',.75)
    if(j===8||j===0)lane+=txt(x*24+12,y*24+19,'★',20,j===8?'#687a9b':'white')
  })
  for(let j=0;j<6;j++)lane+=rnd(j*24,168,24,24,1,j?ink[i]:'url(#porcelain)','#7e8ba3',.7)
  lane+=`<path d="M4 176H13V172L21 180L13 188V184H4Z" fill="${ink[i]}"/><path d="M144 144L180 180L144 216Z" fill="${ink[i]}" stroke="white" stroke-width="1"/>`
  lane+=rnd(0,0,144,144,7,'url(#house'+i+')')+rnd(5,5,134,134,9,'none','#ffffff75',1.3)+
    rnd(15,18,114,114,23,deep[i])+rnd(15,14,114,114,23,'url(#porcelain)','#ffffff',2)+rnd(20,19,104,104,19,'none','#ced8ed')
  for(let j=0;j<4;j++)lane+=group(48+j%2*48,48+Math.floor(j/2)*48,dot(0,1,20,'white')+dot(0,-1,19,deep[i])+dot(0,0,18,ink[i])+dot(0,1,16,light[i])+dot(0,0,13,'#ffffff33'))
  out+=`<g transform="rotate(${((i+turn)%4)*90} 180 180)">${lane}</g>`
 }
 out+=dot(180,180,13,'url(#goldmetal)','#fff')+txt(180,185,'♛',16,'#7f450c')
 let stacks={}

 for(const [u,arr] of Object.entries(r.pieces)){
  if(r.exit.includes(u)&&r.mode!=='Team Up')continue
  arr.forEach((k,j)=>{
   const i=r.colors[u]
   const p=rotate(k<0?rotate([1.5+j%2*2,1.5+Math.floor(j/2)*2],i):cell(i,k),turn)
   ;(stacks[p]||(stacks[p]=[])).push({i,j,p,u,k,on:r.control===state.me&&r.owner===u&&r.legal.includes(j)})
  })
 }
 for(const stack of Object.values(stacks)){
  const cols=Math.ceil(Math.sqrt(stack.length))
  stack.forEach(({i,j,p,u,k,on},z)=>{
   const x=(p[0]+.5)*24+24*((z%cols)-(cols-1)/2)/cols
   const y=(p[1]+.5)*24+24*(Math.floor(z/cols)-(Math.ceil(stack.length/cols)-1)/2)/cols
   out+=group(x,y,`<g><g transform="scale(${k<0?1.38:1/cols})">${pawn(i,j,on)}</g></g>`,`data-piece="${u}-${j}" data-step="${k}" data-color="${(i+turn)%4}" ${on?tap('move',j,'Move '+(j+1)):''}`)
  })
 }
 if(r.mode==='Classic')r.finished.forEach((name,j)=>{
  const [x,y]=rotate([2.5,2.5],(r.colors[name]+turn)%4)
  out+=group((x+.5)*24,(y+.5)*24,dot(0,0,40,'#081735dd','#ffdd81',3)+txt(0,-12,'♛',25,'#ffdd81')+txt(0,18,'#'+(j+1),26,'white'))
 })
 return group(15,71,out)
}
function playLudo(r,u){
 let out=svgStart(602,'ludoArena')+`<defs><pattern id="quilt" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 8L8 0L16 8L8 16Z" fill="none" stroke="#acdfff" opacity=".075"/></pattern></defs>`+rnd(0,0,390,602,25,'url(#navy)')+rnd(0,0,390,602,25,'url(#quilt)')
 const mine=r.control===u, turn=boardTurn(r,u)
 for(let i=0;i<4;i++){
  const name=r.players.find(x=>r.colors[x]===i)
  if(!name)continue
  const q=(i+turn)%4, active=r.control===name, right=q===1||q===2
  const dx=right?26:162, avatar=right?164:24, center=right?96:90
  const canRoll=active&&mine&&!r.dice
  const detail=r.exit.includes(name)?tr('Left','बाहर'):r.finished.includes(name)?tr('Home','घर'):r.pieces[name].filter(p=>p===56).length+'/4  ◆ '+pts(r.balances?.[name]||0)
  const glow=active?'#ffdf75':ink[i]
  const dice=group(dx,28,rnd(-25,-25,50,51,13,canRoll?'url(#lime)':'#041334',glow,1.6)+
     '<g transform="scale(.76)" opacity="'+(active||name===r.rolledBy?1:.62)+'">'+die(r.seatDice?.[name]||((r.rolledBy||r.turn)===name?r.last:0),name===r.rolledBy)+'</g>'+
     rnd(-27,-28,54,56,10,'transparent'), 'data-die="'+name+'" '+(canRoll?tap('roll',null,tr('Roll dice','पासा फेंकें')):''))
  out+=group(right?198:4,q>1?444:2,
   rnd(0,4,187,49,23,'#06173a',glow,1.7)+face(name,avatar,28,18,ink[i],active)+
   txt(center,23,(r.mode==='Team Up'?(i%2?'B · ':'A · '):'')+short(name,r.mode==='Team Up'?7:9),12,active?'#ffef8b':'white')+
   txt(center,39,detail,10,'#cee3ff')+dice)
 }
 out+=board3(r,u)
 const moveNow=mine&&!!r.dice
 const other=r.owner!==u&&mine
 const label=moveNow?tr('Tap a glowing piece','चमकती गोटी छुएँ'):mine?tr('Tap your dice','अपने पासे पर टैप करें'):short(r.control)+tr(' to play',' की बारी')
 out+=group(195,532,rnd(-142,-22,284,44,22,mine?'url(#lapis)':'#081b41',mine?'#ffe385':'#5171b4',1.4)+
 txt(0,5,label+(other?' · '+short(r.owner,7):''),other?13:16,'#fff6d5'))
 if(moveNow){
  r.legal.forEach((n,j)=>{out+=group(195+(j-(r.legal.length-1)/2)*64,578,rnd(-29,-19,58,38,15,ink[r.colors[r.owner]],'white')+txt(0,5,'● '+(n+1),14),tap('move',n,'Move '+(n+1)))})
 }else out+=txt(195,581,r.log.slice(-1)[0]||tr('Roll a six to start','गोटी खोलने के लिए 6 लाएँ'),12,'#dbe6ff')
 return out+'</svg>'
}


function chip(x,y,color,n=3){
 let s=''
 for(let j=0;j<n;j++)s+=`<ellipse cx="${x}" cy="${y-j*4}" rx="15" ry="6.5" fill="${color}" stroke="#2d100f"/><ellipse cx="${x}" cy="${y-j*4-1}" rx="13" ry="5" stroke="white" fill="none" stroke-width="2.4" stroke-dasharray="4 5"/>`
 return s
}
function card3(c,x,y,a,z=1,wild=false,original=null){
 const red=/[♥♦]/.test(c),color=red?'#cc1939':'#151a2f'
 let items=rnd(-30,-37,60,82,7,'#011a1570')+rnd(-28,-39,56,81,6,'#031c1b')+rnd(-28,-41,56,80,6,c?'url(#white)':'#98203b','#fff',1.3)
 if(!c)items+=rnd(-24,-37,48,72,4,'url(#woven)','#ffd786')+txt(0,6,'♛',23,'#ffe297')
 else if(c==='★')items+=txt(0,2,'★',27,'#c1790b')+txt(0,21,'JOKER',10,color)
 else items+=txt(-16,-21,c[0]==='T'?'10':c[0],18,color)+txt(-16,-7,c[1],14,color)+txt(2,13,c[1],30,color)+txt(16,32,c[0]==='T'?'10':c[0],15,color)
 if(wild&&c!=='★')items+=rnd(-28,-41,56,80,6,'none','#ecaf37',2.6)+dot(21,-34,8,'#ecaf37')+txt(21,-30,'★',11,'#3c2204')
 if(original&&wild){
  const from=original==='★'?'★':original.replace('T','10')
  const to=c.replace('T','10')
  items+=rnd(-25,24,50,17,5,'#5d3912','#ffe394',1)+txt(0,37,from+'→'+to,10,'#fff5c7')
 }
 let before=''
 if(original&&wild){
  const oc=/[♥♦]/.test(original)?'#cc1939':'#151a2f'
  before='<g class="jokerBefore" opacity="0">'+rnd(-28,-41,56,80,6,'url(#white)','#ffcf60',3)+(original==='★'?txt(0,7,'★',31,'#b87d12'):txt(-15,-17,original[0]==='T'?'10':original[0],17,oc)+txt(0,12,original[1],30,oc))+txt(0,32,'JOKER',11,'#ad7615')+'</g>'
 }
 return group(x,y,`<g transform="rotate(${a}) scale(${z})"><g class="dealCard${original&&wild?' wildTransform':''}">${items}</g>${before}</g>`)
}
const feltArt='felt.webp',dealerArt='dealer.webp'
function dealerAvatar(r,u,x,y,size=96){
 const allowed=u!=='admin'&&['result','lobby'].includes(r.phase)
 const thanks=r.tipEvent&&r.tipEvent.by===u
 const label=thanks?tr('Thank you!','धन्यवाद!'):tr('DEALER','डीलर')
 return group(x,y,`<g class="dealerCharacter"><ellipse cx="0" cy="${size*.34}" rx="${size*.47}" ry="${size*.16}" fill="#0008"/><image xlink:href="${dealerArt}" x="${-size/2}" y="${-size/2}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/></g>`+
 rnd(-37,size*.37,74,19,9,'#102a24','#cfb36c',.8)+txt(0,size*.37+13,label,10,'#ffe49a')+
 (allowed?group(size<90?size*.90:0,size<90?size*.16:size*.37+34,rnd(-31,-9,62,23,10,'url(#goldmetal)','#fff0ad')+txt(0,6,'TIP  +',11,'#301b08'),tap('sheet','tip','Tip dealer')):''))
}
const landscapeCards=()=>typeof window!=='undefined'&&!!window.matchMedia?.('(orientation: landscape)').matches
function isWild(hand,c,mode,joker=null){
 if(c==='★')return true
 if(!c)return false
 if(mode==='AK47')return 'AK47'.includes(c[0])
 if(mode==='Choice Joker')return c[0]===joker
 if(mode!=='Low Joker'&&mode!=='High Joker'&&mode!=='Low High')return false
 const ranks='23456789TJQKA',values=hand.filter(v=>v&&v!=='★').map(v=>ranks.indexOf(v[0]))
 const rank=ranks.indexOf(c[0])
 return (mode!=='High Joker'&&rank===Math.min(...values))||(mode!=='Low Joker'&&rank===Math.max(...values))
}
function playCards(r,u,wide=landscapeCards()){
 const mine=r.turn===u,active=r.active.includes(u),seen=r.seen.includes(u),two=r.active.length===2,result=r.phase==='result'
 const W=wide?720:390,H=wide?330:515,C=W/2, winners=r.result?.winners||[]
 let out=svgStart(H,'cardsArena'+(wide?' wideCards':''),W)+`<defs>
 <pattern id="woven" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L6 6M6 0L0 6" stroke="#ffd680" opacity=".7" stroke-width=".8"/></pattern>
 <clipPath id="feltEdge"><rect width="${W}" height="${H}" rx="20"/></clipPath></defs>
 <g clip-path="url(#feltEdge)">${wide?`<image xlink:href="${feltArt}" width="${H}" height="${W}" transform="translate(${W} 0) rotate(90)" preserveAspectRatio="none"/>`:`<image xlink:href="${feltArt}" width="${W}" height="${H}" preserveAspectRatio="none"/>`}</g>`
 const start=Math.max(0,r.players.indexOf(u))
 const arr=r.players.slice(start).concat(r.players.slice(0,start))
 const positions=wide?[[C-91,277],[101,265],[55,172],[101,80],[C,53],[619,80],[665,172],[619,265]]:[[195,458],[65,390],[46,246],[76,111],[195,53],[314,111],[344,246],[325,390]]
 const places={2:[0,4],3:[0,3,5],4:[0,2,4,6],5:[0,2,3,5,6],6:[0,1,3,4,5,7],7:[0,1,2,3,5,6,7],8:[0,1,2,3,4,5,6,7]}
 arr.forEach((x,i)=>{
  const idx=places[arr.length][i], [cx,cy]=positions[idx],live=r.active.includes(x),on=result?winners.includes(x):x===r.turn, reveal=r.reveal?.[x]
  const ev=result?r.evaluation?.[x]:null
  const status=result&&on?tr('WINNER','विजेता'):live?(r.seen.includes(x)?tr('Seen','सीन'):tr('Blind','ब्लाइंड')):tr('Pack','पैक')
  let s=(on?dot(0,-10,30,'#fff7a74d','#fbe167',2):'')+face(x,0,-10,23,'url(#goldmetal)',on&&!result)
  if(x!==u&&live&&!result)s+=card3('',-30,-8,-16,.27)+card3('',-23,-8,-4,.27)
  const hiddenWinner=result&&on&&r.result.reason==='Last standing'
  if(result&&(reveal||hiddenWinner)){
   const original=hiddenWinner?['','','']:r.mode==='2 Card'?[...reveal,'★']:reveal
   const cards=ev?.resolved||original
   s+=cards.map((c,j)=>card3(c,(j-(cards.length-1)/2)*24,-10,(j-1)*9,.52,ev?ev.wild.includes(j):isWild(cards,c,r.mode,r.jokerRank),ev?.wild.includes(j)?ev.original[j]:null)).join('')
  }
  s+=rnd(-45,12,90,ev?41:34,10,'#130c13')+rnd(-45,10,90,ev?41:34,10,'url(#obsidian)',on?'#fff66b':'#ddae5a',on?2:1)+txt(0,23,short(x,9),11.5,on?'#fff688':'white')+
  (ev?txt(0,35,ev.category,10,on?'#ffe894':'#e0efe5'):'')+txt(0,ev?47:37,result?'◆ '+pts(r.result.awards[x]||0):'◆ '+pts(r.balances?.[x]||0),10,'#ffdc80')
  s+=rnd(-32,-49,64,15,7,on?'#ffe176':'#042721','#a5b885',.5)+txt(0,-38,status,10,on?'#362300':'#e7ffe1')
  if(x===r.dealer&&!result)s+=dot(23,-26,10,'#fff5cd','#cba44b')+txt(23,-22,'D',12,'#54330d')
  out+=group(cx,cy,s,`class="chair" data-seat="${x}" data-hand="${result&&reveal?'open':hiddenWinner?'hidden':'none'}" opacity="${live||on||reveal?1:.6}"`)
 })
 const py=wide?(result?151:143):220, hx=wide?C+65:C,hy=wide?255:348
 out+=txt(C,wide?(result?119:108):116,'◆  '+r.mode.toUpperCase()+'  ◆',12,'#fbe2a0')
 out+=dealerAvatar(r,u,wide?C+141:C,wide?108:151,wide?92:84)
 if(r.mode==='Choice Joker'&&r.jokerRank){
  const jx=wide?C-149:109,jy=wide?113:195
  out+=group(jx,jy,rnd(-45,-17,90,34,12,'#251b20','#ffdc89')+txt(0,-2,'TABLE JOKER',9,'#ffda7b')+txt(0,12,r.jokerRank==='T'?'10':r.jokerRank,15,'white'))
 }
 out+=group(C,py,chip(-24,0,'#b82038')+chip(24,0,'#2068e1',4)+chip(0,6,'#eaa311',6),'id="potChips"')
 out+=rnd(C-73,py+16,146,41,20,'url(#goldmetal)')+rnd(C-71,py+18,142,37,18,'#002319','#a6bc68')+txt(C,py+43,'◆ '+pts(r.pot),r.pot>9999999?14:20,'#fff1a4')+txt(C,py+72,'MAX  '+pts(r.fee*250),11,'#c1e5c5')
 if(result){
   out+=txt(C,wide?233:356,winners.length===1?(winners[0]===u?tr('You win!','आप जीते!'):short(winners[0],15)+' '+tr('wins!','जीते!')):tr('Hand complete','राउंड पूरा हुआ'),20,'#ffe392')
   if(r.result.reason==='Last standing'&&!wide)out+=txt(C,381,tr('Winner’s cards stay hidden','विजेता के पत्ते बंद रहेंगे'),12,'#d4e5d3')
 }else if(active){
  const hand=seen?[...r.hand]:['','','']
  if(seen&&r.mode==='2 Card')hand.push('★')
  const peek=!seen&&!r.offer, spacing=wide?43:51,scale=wide?.80:1.08
  let cards=hand.map((c,i)=>card3(c,hx+(i-1)*spacing,hy+(i===1?0:8),(i-1)*10,scale,isWild(hand,c,r.mode,r.jokerRank))).join('')
  if(peek)cards+=rnd(hx-59,hy-16,118,35,17,'url(#goldmetal)','#fff6c1',1.4)+txt(hx,hy+7,tr('SEE CARDS','पत्ते देखें'),15,'#3c1609')
  out+='<g '+(peek?tap('see',null,tr('See cards','पत्ते देखें')):'')+'>'+cards+'</g>'
  const sx=wide?C-128:C,sy=wide?196:402
  out+=rnd(sx-84,sy,168,25,12,'#001c18aa','#e2c573',.6)+txt(sx,sy+17,r.offer?tr('All in offer','ऑल इन ऑफ़र'):mine?tr('Your turn','आपकी बारी'):short(r.turn,9)+' • '+tr('playing','चाल'),13,'#fff2ad')
 }else out+=txt(C,wide?225:324,r.players.includes(u)?tr('Packed • watching','पैक • देख रहे हैं'):tr('Joining next hand','अगले राउंड में खेलेंगे'),15)
 let controls=''
 if(!result&&active&&r.offer)controls=panel(tr('All in','ऑल इन')+' • '+pts(r.offer.each)+' '+tr('each','प्रति खिलाड़ी')+' • 10% '+(mine?tr('Waiting for response','जवाब का इंतज़ार'):acts(btn(tr('Accept','स्वीकार'),'accept',null,'green'),btn(tr('Reject','रद्द करें'),'reject'))))
 else if(!result&&active)controls=acts(btn(tr('Pack','पैक'),'pack',null,'red'),
    mine?btn((seen?tr('Chaal','चाल'):tr('Blind ','ब्लाइंड ')+(r.count+1)+'/3')+' · '+pts(r.due),'call',null,'green'):'',
    mine&&r.target?btn(tr('Side show · ','साइड शो · ')+short(r.target,7),'side',null,'violet'):'',
    mine&&two?btn(tr('Show · ','शो · ')+pts(r.due),'show')+(!r.offered?btn(tr('All in','ऑल इन'),'sheet','all','gold'):''):'')
 return out+'</svg><div class="controls"><div class="lastPlay">'+esc(result&&r.result.reason==='Last standing'?tr('Winner’s cards hidden • all other hands open','विजेता के पत्ते बंद • बाकी सभी खुले'):r.log.at(-1)||'')+'</div>'+controls+'</div>'
}
function tickRing(seconds){
 const node=root.querySelector?.('.turnring')
 if(!node)return
 const length=Number(node.getAttribute('r'))*2*Math.PI
 node.setAttribute('stroke-dasharray',length)
 node.setAttribute('stroke-dashoffset',length*(1-Math.min(1,seconds/(state.room.game==='Ludo'?15:20))))
 node.setAttribute('stroke',seconds<5?'#ff5049':'#ffef4c')
}

