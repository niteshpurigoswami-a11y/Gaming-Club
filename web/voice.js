
let stream,privateTeam=false,peers={}
function stopVoice(){
 stream?.getTracks().forEach(t=>t.stop());stream=null
 for(let pc of Object.values(peers))pc.close()
 peers={}
}
function canTalk(u){
 const r=state?.room
 return stream&&r?.seats.includes(u)&&u!==state.me&&(!privateTeam||(r.mode==='Team Up'&&r.players[(r.players.indexOf(state.me)+2)%4]===u))
}
async function voice(team){
 if(stream){stopVoice();draw();return}
 try{
  privateTeam=team
  stream=await navigator.mediaDevices.getUserMedia({audio:true})
  for(let u of state.room.seats)if(canTalk(u))send('signal',[u,{team,hello:true}])
  draw()
 }catch(e){stopVoice();toast('Allow microphone on HTTPS')}
}
async function receive(u,data){
 if(!canTalk(u)||!!data.team!==privateTeam)return
 const signal=x=>send('signal',[u,{team:privateTeam,...x}])
 let pc=peers[u]
 if(!pc||data.hello||data.sdp?.type==='offer'){
  pc?.close()
  pc=peers[u]=new RTCPeerConnection({iceServers:state.ice||[]})
  stream.getTracks().forEach(t=>pc.addTrack(t,stream))
  pc.onicecandidate=e=>{if(e.candidate)signal({ice:e.candidate})}
  pc.ontrack=e=>{pc.audio=new Audio();pc.audio.srcObject=e.streams[0];pc.audio.play().catch(()=>toast('Enable audio'))}
 }
 if(data.ice)await pc.addIceCandidate(data.ice)
 if(data.sdp)await pc.setRemoteDescription(data.sdp)
 if(data.hello||data.sdp?.type==='offer'){
  await pc.setLocalDescription()
  signal({sdp:pc.localDescription})
 }
}

