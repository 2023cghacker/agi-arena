import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {match} from '../judge.js'
import {start,step,winners} from '../engine.js'
import assert from 'node:assert/strict'

const ids=['jade','ember','iris']
const seats=['012','021','102','120','201','210']
const hash=src=>createHash('sha256').update(src).digest('hex')
const root='evolution/results'
mkdirSync(root,{recursive:true})
const meta={engine:hash(readFileSync('engine.js')),judge:hash(readFileSync('judge.js'))}
const run=process.argv[2]
if(!/^(v[1-9]|check[2-9]|verify)$/.test(run||''))throw Error('Use v1, v2, v3, check2, check3 or verify')
function load(names){
  return names.map(n=>readFileSync('evolution/'+n.slice(0,-1)+'/v'+n.slice(-1)+'.js','utf8'))
}
function analyze(replay){
  const s=start(3), stats=replay.names.map(name=>({name,deaths:0,crystals:0,coins:0,landPts:0,at40:0,at80:0}))
  assert.equal(replay.actions.length,120)
  for(const actions of replay.actions){
    step(s,actions)
    for(const e of s.events){
      if(e.type==='ko')stats[e.victim].deaths++
      if(e.type==='prize')stats[e.t][e.points===180?'crystals':'coins']++
    }
    s.teams.forEach((t,i)=>{
      stats[i].landPts+=t.land
      if(s.turn===40||s.turn===80)stats[i]['at'+s.turn]=t.score
    })
  }
  assert.deepEqual(s.teams,replay.teams)
  assert.deepEqual(winners(s),replay.winners)
  return stats.map((v,i)=>{
    const {score,bonus,kills}=s.teams[i]
    assert.equal(score,v.landPts+bonus+35*kills)
    return {...v,score,bonus,kills,win:replay.winners.includes(i)?1/replay.winners.length:0}
  })
}
async function round(tag,names){
  const rows=[]
  const frozen=load(names)
  for(const seat of seats){
    const order=[...seat].map(i=>names[i])
    const file=root+'/'+tag+'-'+seat+'.json'
    const src=[...seat].map(i=>frozen[i])
    const snapshot={...meta,names:order,hashes:src.map(hash)}
    if(!existsSync(file)){
      const replay={...snapshot,...await match(src)}
      analyze(replay)
      writeFileSync(file,JSON.stringify(replay)+'\n',{flag:'wx'})
    }
    const rep=JSON.parse(readFileSync(file))
    for(const [key,val] of Object.entries(snapshot))assert.deepEqual(rep[key],val)
    const row=analyze(rep)
    rows.push(row)
    console.log(tag,seat,row.map(t=>t.name+'='+t.score).join(' '))
  }
  assert.deepEqual(load(names).map(hash),frozen.map(hash),'Source changed during tournament')
  const avg=names.map(name=>{
    const group=rows.flat().filter(x=>x.name===name)
    const out={name}
    for(const k of Object.keys(group[0]).slice(1)){
      const sum=group.reduce((a,x)=>a+x[k],0)
      out[k]=+(k==='win'?sum:sum/6).toFixed(1)
    }
    return out
  })
  const sum={tag,avg,rows}
  writeFileSync(root+'/'+tag+'.json',JSON.stringify(sum,null,2)+'\n')
  console.log(JSON.stringify(avg))
}
if(/^v[1-9]$/.test(run))await round(run,ids.map(t=>t+run[1]))
if(run.startsWith('check'))for(const i of ids)await round(run+'-'+i,ids.map(t=>t+(t===i?run.at(-1):'1')))
if(run==='verify'){
  const {readdirSync}=await import('node:fs')
  for(const f of readdirSync(root).filter(n=>/-[012]{3}\.json$/.test(n))){
    const r=JSON.parse(readFileSync(root+'/'+f))
    assert.deepEqual(r.hashes,load(r.names).map(hash))
    assert.equal(meta.engine,r.engine)
    assert.equal(meta.judge,r.judge)
    analyze(r)
    console.log('OK',f)
  }
}
