export const LIMIT=4096, TURNS=120, VERSION="colony/1", R=7
export const dirs=[[0,0],[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
const radius=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
const cells=[], id=new Map()
for(let r=-R;r<=R;r++)for(let q=-R;q<=R;q++)if(radius(q,r)<=R){
  id.set(q+','+r,cells.length)
  cells.push([q,r])
}
const next=cells.map(([q,r],i)=>dirs.map(([x,y])=>id.get([q+x,r+y].join())??i))
const near=next.map(row=>[...new Set(row)])
export const board={cells,next,near,dirs,radius:R,turns:TURNS}
export function start(n){
  if(n!==2&&n!==3)throw Error('只支持 2 或 3 个 Agent')
  const bases=(n===3?[[6,-3],[-3,6],[-3,-3]]:[[6,-3],[-6,3]]).map(c=>id.get(c.join()))
  const teams=bases.map((b,i)=>({
    units:next[b].map((_,j)=>({at:next[b][j?1+(j-1+(n===3?2:3)*i)%6:0],wait:0})),
    score:0,kills:0,land:7,bonus:0
  }))
  const owner=cells.map((_,i)=>bases.findIndex(b=>near[b].includes(i)))
  const prizes=dirs.map(([x,y],i)=>({at:id.get([4*x,4*y].join()),points:i?65:180,wait:i?0:9}))
  return {turn:0,bases,teams,prizes,owner,events:[]}
}
export function validate(a){
  if(!Array.isArray(a)||a.length!==7||Array.from(a).some(x=>!Number.isInteger(x)||x<0||x>6))
    throw Error('act 必须返回 7 个 0–6 的整数')
}
export function step(state,actions){
  if(state.turn>=TURNS||actions.length!==state.teams.length)throw Error('回合或参赛人数无效')
  actions.forEach(validate)
  const {teams,bases,prizes,owner}=state
  state.turn++
  const events=state.events=[]
  // Everyone moves on the same snapshot. Tally influence before removing anyone.
  const power=cells.map(()=>teams.map(()=>0))
  teams.forEach(({units},t)=>units.forEach((u,j)=>{
    if(u.wait)return
    u.at=next[u.at][actions[t][j]]
    for(const c of near[u.at])power[c][t]++
  }))
  const claims=cells.map(()=>new Set())
  teams.forEach(({units},t)=>units.forEach((u,j)=>{
    if(u.wait){
      if(!--u.wait){
        u.at=next[bases[t]][0]
        events.push({type:'spawn',t,at:u.at})
      }
      return
    }
    const at=u.at, p=power[at], high=Math.max(...p), best=p.indexOf(high)
    if(high>p[t]&&p.lastIndexOf(high)===best&&!near[bases[t]].includes(at)){
      u.wait=5
      teams[best].kills++
      teams[best].score+=35
      events.push({type:'ko',t:best,victim:t,at,points:35})
      return
    }
    claims[at].add(t)
  }))
  claims.forEach((s,i)=>{if(s.size===1)owner[i]=s.values().next().value})
  for(const p of prizes){
    if(p.wait){p.wait--;continue}
    if(claims[p.at].size===1){
      const t=claims[p.at].values().next().value
      teams[t].score+=p.points
      teams[t].bonus+=p.points
      events.push({type:'prize',t,at:p.at,points:p.points})
      p.wait=p.points===180?19:11
    }
  }
  teams.forEach((team,t)=>{
    team.land=owner.filter(x=>x===t).length
    team.score+=team.land
  })
  return state
}
export function winners(s){
  const top=Math.max(...s.teams.map(t=>t.score))
  return s.teams.flatMap((t,i)=>t.score===top?[i]:[])
}
