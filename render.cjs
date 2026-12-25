const fs=require('fs'),vm=require('vm'),sharp=require('sharp')
const pages=JSON.parse(require('child_process').execFileSync('python',['build_preview.py']))
let els={},c=vm.createContext({document:{body:{},getElementById:id=>els[id]??={querySelectorAll:()=>[],value:''}},localStorage:{},WebSocket:class{},location:{},navigator:{},setInterval:()=>{}})
for(const src of ['arena','club','voice'])vm.runInContext(fs.readFileSync('web/'+src+'.js','utf8'),c)
async function render(){
for(const [i,wide,name] of [[5,false,"Ludo"],[9,false,"TeenPatti"],[9,true,"TeenPatti_Landscape"],[14,true,"TeenPatti_Showdown"],[15,true,"TeenPatti_PackWin"],[18,true,"TeenPatti_ChoiceJoker"]]){
 c.snap=pages[i]
 const dealer=await sharp('web/dealer.webp').png().toBuffer()
 const table=await sharp('web/felt.webp').resize(780).jpeg({quality:93}).toBuffer()
 let svg=vm.runInContext("state=snap;draw();"+(i===5?"playLudo":"playCards")+"(state.room,state.me,"+wide+")",c)
 svg=svg.slice(0,svg.lastIndexOf('</svg>')+6).replaceAll('felt.webp','data:image/jpeg;base64,'+table.toString('base64')) .replaceAll('dealer.webp','data:image/png;base64,'+dealer.toString('base64')).replaceAll('faces.jpg','data:image/jpeg;base64,'+fs.readFileSync('web/faces.jpg').toString('base64'))
 await sharp(Buffer.from(svg)).resize(780).png().toFile('examples/'+name+'.png')
}}
render().catch(e=>{console.error(e);process.exitCode=1})
