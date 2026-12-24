// Runs the screen rendering functions with real server snapshots piped by ui_fixture.py.
// A mock DOM exercises rendering logic, not browser layout.
const vm=require('node:vm'), fs=require('node:fs')
const elements={}
const context=vm.createContext({
  document:{getElementById:id=>elements[id]??={querySelectorAll:()=>[],value:''}},
  location:{protocol:'http:',host:'localhost'},WebSocket:class{},navigator:{},localStorage:{},setInterval:()=>{}
})
for(const file of ['club','voice'])vm.runInContext(fs.readFileSync('web/'+file+'.js','utf8'),context)
for(const snap of JSON.parse(fs.readFileSync(0,'utf8'))){
 context.snap=snap
 vm.runInContext("state=snap; draw()",context)
 if(!elements.root.innerHTML.includes(snap.me))throw Error('Render failed')
 if(!snap.room)for(const page of ['Home','Wallet','Profile','Friends','Ranking','Admin']){
  vm.runInContext("tab='"+page+"';draw()",context)
 }
}
console.log('Render checks passed')
