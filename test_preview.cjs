const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const els={},ctx=vm.createContext({
 document:{body:{},getElementById:id=>els[id]??={querySelectorAll:()=>[],value:''}},
 navigator:{},location:{},setTimeout:()=>0,clearTimeout:()=>{},console
})
const source=fs.readFileSync('Preview.html','utf8').split('<script>')[1].split('</script>')[0]
vm.runInContext(source,ctx)
const run=code=>vm.runInContext(code,ctx)
function select(i){run('switchPage('+i+')')}
function click(a,v=null){ctx.action=a;ctx.value=v;run('root.onclick({target:{closest:()=>({dataset:{a:action,v:JSON.stringify(value)}})}})')}
select(1);assert.equal(run('state.room.dice'),0);click('roll');assert.equal(run('state.room.dice'),5)
assert.deepEqual(JSON.parse(run('JSON.stringify(state.room.legal)')),[2,3])
click('move',2);assert.equal(run('state.room.pieces.Nitesh[2]'),22)
select(1);click('roll');click('move',3);assert.equal(run('state.room.pieces.Nitesh[3]'),9)
select(3);click('roll');assert.equal(run('state.room.pieces.Sahil[0]'),8);assert.equal(run('state.room.dice'),0)
select(2);assert.equal(run('state.room.hand.length'),0);click('see');assert.equal(run('state.room.hand.length'),3)
click('side');assert.equal(run('state.room.active.length'),7)
select(2);click('call');assert.equal(run('state.room.pot'),18000)
select(2);click('see');click('call');assert.equal(run('state.room.pot'),20000)
select(2);click('pack');assert.equal(run('state.room.active.includes(state.me)'),false)
console.log('Offline scripted practice: all ten transitions passed')

for(const [rank,index] of [['9',17],['T',18],['J',19]]){
 select(16);assert.equal(run('state.room.phase'),'joker');click('chooseJoker',rank);assert.equal(run('state.room.jokerRank'),rank);assert.equal(run('step'),index)
}
console.log('All three Choice Joker options validated in offline practice')
