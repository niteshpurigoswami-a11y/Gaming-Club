const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const els={},calls=[],sockets=[],scheduled=new Map()
let n=0,reply={ok:true,status:200}
class Socket{
 constructor(){sockets.push(this);this.readyState=1}
 close(){this.readyState=3;this.onclose?.({code:1000})}
}
const c=vm.createContext({
 document:{body:{},getElementById:id=>els[id]??={querySelectorAll:()=>[],value:''}},
 location:{protocol:'http:',host:'localhost'},navigator:{},localStorage:{},WebSocket:Socket,
 fetch:async (path,opts)=>{calls.push(path);return reply},setInterval:()=>{},setTimeout:(fn)=>{scheduled.set(++n,fn);return n},clearTimeout:id=>scheduled.delete(id)
})
for(const file of ['arena','club','voice'])vm.runInContext(fs.readFileSync('web/'+file+'.js','utf8'),c)
const run=code=>vm.runInContext(code,c)
async function test(){
 run("state={me:'admin'};connected=true")
 await run("logout()")
 assert.equal(calls.at(-1),'/logout')
 assert.equal(run('state'),null)
 assert.match(els.root.innerHTML,/Sign in/)
 assert.equal(scheduled.size,0)
 assert.equal(sockets.length,1)
 run("connect();state={me:'admin'};connected=true")
 const w=sockets.at(-1)
 w.readyState=3;reply={status:401,ok:false};await w.onclose({code:1006})
 assert.equal(calls.at(-1),'/session');assert.equal(run('state'),null)
 assert.equal(scheduled.size,0)
 run("connect();state={me:'admin'};connected=true")
 const w2=sockets.at(-1)
 w2.readyState=3;reply={status:200,ok:true};await w2.onclose({code:1006})
 assert.equal(run('state.me'),'admin')
 assert.equal(scheduled.size,2) // Toast expiry and reconnection
 console.log('Logout UI, stale authentication and ordinary reconnect checked')
}
test().catch(e=>{console.error(e);process.exitCode=1})
