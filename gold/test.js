import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create,observe,step,move,dist,winners,validate} from './engine.js'
import {match} from './judge.js'
const stop=Array.from({length:4},()=>Array.from({length:7},()=>[0,0]))
const bots=['swift','duo','scout','rush'].map(n=>readFileSync('gold/'+n+'.js','utf8'))
test('seeds, all 12 waves, 2–4 seats, rectangular layouts and clearances',()=>{
  assert.throws(()=>create(5,0))
  assert.throws(()=>create(2,-1))
  assert.notDeepEqual(create(2,5).board,create(2,6).board)
  for(const n of [2,3,4])for(let seed=0;seed<60;seed++){
    const aspect=[16/9,1,390/844][seed%3]
    const g=create(n,seed,aspect), b=g.board
    assert.deepEqual(g,create(n,seed,aspect))
    assert(Math.abs(b.width/b.height-aspect)<1e-6)
    assert.equal(b.walls.length,20)
    assert.equal(b.grass.length,12)
    const symmetric=points=>{
      for(const p of points)for(const sx of [-1,1])for(const sy of [-1,1]){
        assert(points.some(q=>q.x===p.x*sx&&q.y===p.y*sy&&p.w===q.w&&p.h===q.h&&p.value===q.value))
      }
    }
    symmetric(b.walls);symmetric(b.grass)
    if(n===4)symmetric(b.bases)
    for(const [j,r] of b.walls.entries()){
      assert(Math.abs(r.x)+r.w/2+2*b.body<b.width/2)
      assert(Math.abs(r.y)+r.h/2+2*b.body<b.height/2)
      for(const [i,q] of b.walls.slice(0,j).entries()){
        if(j<8&&j%2===1&&i===j-1)continue
        assert(Math.abs(r.x-q.x)>(r.w+q.w)/2+2*b.body||Math.abs(r.y-q.y)>(r.h+q.h)/2+2*b.body)
      }
    }
    for(let i=0;i<120;i++){
      const {coins}=g.state
      if(i%10===0){
        assert.equal(coins.length,44+Number(i%30===20))
        assert.equal(coins.reduce((x,c)=>x+c.value,0),i%30===20?68:60)
        symmetric(coins)
        const inner=coins.filter(c=>Math.abs(c.x)<=b.width/4&&Math.abs(c.y)<=b.height/4)
        assert.equal(inner.length,24+Number(i%30===20))
        assert.equal(inner.filter(c=>c.value===3).length,8)
        for(const p of coins){
          assert(b.walls.every(r=>Math.abs(p.x-r.x)>r.w/2+b.body||Math.abs(p.y-r.y)>r.h/2+b.body))
          assert(coins.every(q=>q===p||dist(p,q)>2*b.pickup))
        }
      }
      step(g,stop.slice(0,n))
      assert.equal(g.state.events.some(e=>e.type==='wave'),(i+1)%10===0&&i!==119)
    }
    assert.throws(()=>step(g,stop.slice(0,n)))
  }
})
test('grass hides coins, opponents and events until a teammate scouts the same patch',()=>{
  const {board:b,state:s}=create(3,2)
  const [a,z]=b.grass
  const place=(u,p)=>Object.assign(u,{x:p.x,y:p.y})
  place(s.teams[1].units[0],a)
  place(s.teams[1].units[1],z)
  s.coins=[a,z,{x:0,y:0}]
  s.events=[{type:'take',t:1,...a},{type:'split',...z}]
  const check=(units,coins)=>{
    const view=observe(b,s,0)
    assert.equal(view.teams[0].units.length,7)
    assert.equal(view.teams[1].units.length,units)
    assert.equal(view.coins.length,coins)
    assert.deepEqual(view.events,[])
  }
  check(5,1)
  place(s.teams[0].units[3],a)
  check(6,2)
  place(s.teams[0].units[4],a)
  place(s.teams[0].units[3],b.bases[0])
  check(6,2)
  place(s.teams[0].units[4],b.bases[0])
  check(5,1)
})
test('uniform movement, wall sliding and rectangular bounds',()=>{
  const b=create(3,1).board
  b.walls=[{x:100,y:0,w:20,h:120}]
  assert.deepEqual(move({x:0,y:0},[.25,-.75],b),move({x:0,y:0},[1/3,-1],b))
  const p=move({x:b.width/2-20,y:0},[1,0],b)
  assert(Math.abs(p.x-b.width/2+13)<1e-6)
  const v=move({x:70,y:0},[1,.4],b)
  assert(v.y>0&&v.x===77)
  assert(Math.abs(dist(move({x:0,y:0},[1,1],b),{x:0,y:0})-42)<1e-6)
  assert.throws(()=>validate(Array(7).fill([2,0])))
})
function fixture(n=2){
  const g=create(n,0)
  g.board.walls=[]
  g.board.bases=[{x:-410,y:0},{x:410,y:0},{x:0,y:410}]
  g.state.coins=[]
  const unit=(t,x,y,carry=0,j=0)=>Object.assign(g.state.teams[t].units[j],{x,y,carry})
  const go=structuredClone(stop.slice(0,n))
  return {g,s:g.state,unit,go}
}
test('first entry beats a closer endpoint and a crowd; only delivery counts',()=>{
  const {g,s,unit,go}=fixture()
  const a=unit(0,-28,0)
  unit(1,0,42);unit(1,0,44,0,1)
  go[0][0]=[1,0];go[1][0]=go[1][1]=[0,-1]
  s.coins=[{x:0,y:0,value:8}]
  step(g,go)
  assert.equal(s.events[0].t,0)
  assert.equal(s.events[0].type,'take')
  assert.deepEqual(winners(s),[0,1])
  assert.equal(s.coins.length,0)
  unit(0,-330,0,8)
  go[0][0]=[-1,0]
  step(g,go)
  assert.equal(a.carry,0)
  assert.equal(s.teams[0].score,8)
  assert.deepEqual(winners(s),[0])
})
test('crossing paths split cargo, not banked coins, even at equal fixed speed',()=>{
  const {g,s,unit,go}=fixture()
  const a=unit(0,-20,0,1),b=unit(1,20,0)
  s.teams[0].score=10
  go[0][0]=[.25,0];go[1][0]=[-1,0]
  step(g,go)
  assert.deepEqual([a.x,b.x,a.carry,b.carry],[22,-22,.5,.5])
  assert.equal(s.events.filter(e=>e.type==='split').length,1)
  assert.equal(s.teams[0].score,10)
})
test('contact triggers once until separation, pooled sharing conserves cents',()=>{
  const {g,s,unit,go}=fixture(3)
  const a=unit(0,0,0,1),b=unit(1,20,0),c=unit(2,-20,0)
  step(g,go)
  assert.deepEqual([a.carry,b.carry,c.carry],[.34,.33,.33])
  s.coins=[{x:0,y:25,value:1}]
  step(g,go)
  assert.equal(a.carry,1.34)
  assert(!s.events.some(e=>e.type==='split'))
  go[1][0]=[1,0]
  step(g,go)
  go[1][0]=[-1,0]
  step(g,go)
  assert.deepEqual([a.carry,b.carry,c.carry],[.84,.83,.33])
})
test('pickup before interception and bank before later contact in a single turn',()=>{
  const {g,s,unit,go}=fixture()
  const a=unit(0,0,0),b=unit(1,60,0)
  go[0][0]=[1,0]
  s.coins=[{x:30,y:0,value:3}]
  step(g,go)
  assert.deepEqual(s.events.map(e=>e.type),['take','split'])
  assert.deepEqual([a.carry,b.carry],[1.5,1.5])
  unit(0,-320,0,3);unit(1,-385,0)
  go[0][0]=[-1,0]
  step(g,go)
  assert.equal(s.teams[0].score,3)
  assert.equal(b.carry,0)
})
test('agent runs, budget, bad vectors, replay and score conservation',async()=>{
  for(const code of ['while(true){}','x'.repeat(4097),'function act(){return Array(7).fill([NaN,0])}','function act(){return Array(7).fill(0)}'])
    await assert.rejects(match([code,bots[0]],1),/Agent 1/)
  const r=await match(bots,42)
  assert.deepEqual(r,await match(bots,42))
  const g=create(4,r.seed),score=[0,0,0,0]
  let collected=0
  for(const a of r.actions){
    const s=step(g,a)
    for(const e of s.events){
      if(e.type==='take')collected+=100*e.value
      if(e.type==='bank')score[e.t]+=Math.round(100*e.value)
    }
    const sum=s.teams.reduce((v,t)=>v+t.score+t.units.reduce((x,u)=>x+u.carry,0),0)
    assert.equal(Math.round(100*sum),collected)
  }
  assert.deepEqual(g.state.teams,r.teams)
  assert.deepEqual(r.teams.map(t=>Math.round(100*t.score)),score)
  assert.deepEqual(winners(g.state),r.winners)
  assert.equal((await match(bots.slice(0,2),0)).actions.length,120)
})
