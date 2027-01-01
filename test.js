import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {start,step,board,winners} from './engine.js'
import {match} from './judge.js'
const bots=['spread','pack','gold'].map(n=>readFileSync('agents/'+n+'.js','utf8'))
const still='function act(){return Array(7).fill(0)}'
const stop=Array.from({length:3},()=>Array(7).fill(0))
test('2 or 3 players on one board, 7 unique starts, symmetric sides',()=>{
  assert.throws(()=>start(1));assert.throws(()=>start(4))
  assert.equal(board.cells.length,169)
  for(let n of [2,3]){
    const s=start(n)
    const pts=s.teams.flatMap(t=>t.units.map(u=>u.at))
    assert.equal(new Set(pts).size,n*7)
    for(let j=0;j<7;j++){
      const [q,r]=board.cells[pts[j]]
      assert.deepEqual(board.cells[pts[7+j]],n===3?[-q-r,q]:[-q,-r])
    }
  }
})
test('same-frame majority, KO, scoring and five idle turns',()=>{
  const s=start(3),center=s.prizes[0].at
  s.teams[0].units[0].at=center
  s.teams[1].units[0].at=center
  s.teams[1].units[1].at=board.next[center][1]
  step(s,stop)
  assert.equal(s.teams[1].kills,1)
  assert.equal(s.teams[1].score,s.teams[1].land+35)
  assert.equal(s.owner[center],1)
  assert.equal(s.teams[0].units[0].wait,5)
  for(let i=0;i<5;i++)step(s,stop)
  assert.deepEqual(s.teams[0].units[0],{wait:0,at:s.bases[0]})
})
test('ties protect ownership and prize, crystal respawns',()=>{
  const s=start(3),at=s.prizes[0].at
  s.teams[0].units[0].at=at
  s.teams[1].units[0].at=at
  for(let i=0;i<10;i++)step(s,stop)
  assert.equal(s.owner[at],-1);assert.equal(s.prizes[0].wait,0)
  s.teams[1].units[0].at=s.bases[1]
  step(s,stop);assert.equal(s.teams[0].bonus,180)
  for(let i=0;i<19;i++)step(s,stop)
  assert.equal(s.teams[0].bonus,180)
  step(s,stop);assert.equal(s.teams[0].bonus,360)
})
test('fixed replay and two-player shared victory',async()=>{
  const a=await match(bots)
  assert.deepEqual(a,await match(bots))
  assert.equal(a.actions.length,120)
  const s=start(3)
  a.actions.forEach(x=>step(s,x))
  assert.deepEqual(s.teams,a.teams)
  assert.deepEqual(winners(s),a.winners)
  const b=await match([still,still])
  assert.deepEqual(b.winners,[0,1])
  assert.equal(b.teams[0].score,840)
})
test('length, timeout, errors, isolation',async()=>{
  for(let source of ['//'+ '界'.repeat(1365), 'while(true){}','function act(){return [7]}','???']){
    await assert.rejects(match([still,source]),/Agent 2/)
  }
  const a=await match([still+' '.repeat(4096-still.length),
    'function act(s,b,m){if(typeof process!=="undefined"||typeof fetch!=="undefined"||typeof Date!=="undefined"||Math.random)throw 0; s.teams[1].score=90000;return Array(7).fill(0)}'])
  assert.deepEqual(a.winners,[0,1])
})
