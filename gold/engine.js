export const VERSION='rush/5', TURNS=120, LIMIT=4096
const body=13, speed=42, pickup=27, wave=10, home=56, steps=10
const tau=2*Math.PI
const polar=(a,d)=>({x:d*Math.cos(a),y:d*Math.sin(a)})
const plus=(a,b)=>({x:a.x+b.x,y:a.y+b.y})
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const round=x=>Math.round(x*1e6)/1e6

function random(seed){
  return ()=>{
    seed=(seed+0x6d2b79f5)>>>0
    let x=Math.imul(seed^(seed>>>15),seed|1)
    x^=x+Math.imul(x^(x>>>7),x|61)
    return ((x^(x>>>14))>>>0)/4294967296
  }
}
const origin={x:0,y:0}
const clamp=(x,r)=>Math.max(-r,Math.min(x,r))
const gap=(p,r)=>Math.hypot(Math.max(0,Math.abs(p.x-r.x)-r.w/2),Math.max(0,Math.abs(p.y-r.y)-r.h/2))
const apart=(a,b,d)=>Math.abs(a.x-b.x)>(a.w+b.w)/2+d||Math.abs(a.y-b.y)>(a.h+b.h)/2+d
// Reflect whole wall groups, including both arms of each L, into all four corners.
function mirror(p){
  return [p,{...p,x:-p.x},{...p,x:-p.x,y:-p.y},{...p,y:-p.y}]
}
function terrain(n,seed,aspect){
  if(!Number.isFinite(aspect)||aspect<=0)throw Error('地图比例无效')
  const width=Math.max(680,Math.sqrt(1260000*aspect),680*aspect),height=width/aspect
  const rng=random(seed)
  const corners=mirror({x:-.35*width,y:-.29*height})
  const bases=n===4?corners:n===2?[corners[0],corners[2]]:
    [{x:0,y:-.29*height},corners[2],corners[3]]
  const walls=[],grass=[]
  const b={width,height,bases,walls,grass,body,speed,pickup,home,turns:TURNS,wave}
  function place(target,count,make,clearance){
    for(let j=0;j<count;j++){
      let placed=false
      for(let attempt=0;attempt<2500;attempt++){
        const x=Math.round(rng()*width/2),y=Math.round(rng()*height/2)
        const parts=make(x,y,j)
        const valid=parts.every(p=>p.x-p.w/2>clearance/2&&p.y-p.h/2>clearance/2&&
          p.x+p.w/2<width/2-46&&p.y+p.h/2<height/2-46&&gap(origin,p)>62&&
          bases.every(c=>gap({x:Math.abs(c.x),y:Math.abs(c.y)},p)>90)&&
          target.every(q=>apart(p,q,clearance))&&
          (target===walls||walls.every(q=>apart(p,q,8))))
        if(!valid)continue
        const copies=parts.map(mirror)
        for(let i=0;i<4;i++)for(const group of copies)target.push(group[i])
        placed=true
        break
      }
      if(!placed)throw Error('地图生成失败')
    }
  }
  place(walls,4,(x,y,j)=>{
    const len=86+Math.floor(52*rng()),thick=20
    const h=j===0||j===1||(j===3&&rng()<.5)
    const parts=[{x,y,w:h?len:thick,h:h?thick:len}]
    if(j===0){
      const arm=72+Math.floor(rng()*36)
      parts.push({x:x+(rng()<.5?-1:1)*(len-thick)/2,y:y+(rng()<.5?-1:1)*(arm-thick)/2,w:thick,h:arm})
    }
    return parts
  },52)
  place(grass,3,(x,y,j)=>{
    const w=94+Math.floor(rng()*44),h=68+Math.floor(rng()*22)
    return [{x,y,w:j%2?w:h,h:j%2?h:w}]
  },22)
  return b
}
export function create(n,seed,aspect=16/9){
  if(![2,3,4].includes(n))throw Error('请选择 2 至 4 位 Agent')
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('地图编号应为 0 至 4294967295 的整数')
  const board=terrain(n,seed,aspect)
  const teams=board.bases.map(b=>({
    score:0,units:Array.from({length:7},(_,j)=>({
      ...plus(b,polar(j*tau/6,j?43:0)),carry:0
    }))
  }))
  const state={teams,turn:0,coins:[],events:[]}
  refill(state,board,seed)
  return {board,state,seed,contacts:new Set()}
}
function refill(s,b,seed){
  const k=s.turn/wave+1, rng=random(seed^Math.imul(k,0x9e3779b9))
  s.coins=[]
  // Six mirrored groups in the middle half of each axis, five outside.
  for(let tries=0;s.coins.length<44;tries++){
    if(tries>10000)throw Error('金币生成失败')
    const center=s.coins.length<24
    const x=30+rng()*(b.width*(center ? .25:.5)-(center?30:70))
    const y=30+rng()*(b.height*(center ? .25:.5)-(center?30:70))
    if(!center&&x<=b.width/4&&y<=b.height/4)continue
    const p={x,y,value:s.coins.length<8?3:1}
    // Reserve matching space for the HUD in all four corners, including portrait screens.
    const edgeY=b.height*(b.width<b.height ? .34:.30)
    if(y>.405*b.height||(x>b.width*(b.width<b.height ? .09:.28)&&y>edgeY)||
       dist(p,origin)<58||b.walls.some(r=>gap(p,r)<24)||
       b.bases.some(c=>dist(p,{x:Math.abs(c.x),y:Math.abs(c.y)})<85)||
       s.coins.some(q=>dist(p,q)<58))continue
    s.coins.push(...mirror(p))
  }
  if(k%3===0)s.coins.push({x:0,y:0,value:8})
  s.events.push({type:'wave',wave:k})
}
export const patchAt=(b,p)=>b.grass.find(r=>gap(p,r)===0)
export function visibility(b,s,me){
  const seen=new Set(s.teams[me].units.map(u=>patchAt(b,u)))
  return p=>{
    const patch=patchAt(b,p)
    return !patch||seen.has(patch)
  }
}
export function observe(b,s,me){
  const visible=visibility(b,s,me)
  const teams=s.teams.map(t=>({...t,units:t.units.filter(visible)}))
  // No hidden entity IDs or positions via combat, pickup or bank events.
  const events=s.events.filter(e=>e.type==='wave'||(e.type!=='split'&&e.t===me&&visible(e)))
  return {me,turn:s.turn,teams,coins:s.coins.filter(visible),events}
}
function path(u,vector,b){
  const max=Math.max(Math.abs(vector[0]),Math.abs(vector[1]))||1
  const x=vector[0]/max,y=vector[1]/max,scale=b.speed/(Math.hypot(x,y)||1)
  let p={x:u.x,y:u.y}
  const points=[{...p}]
  // Sweep one axis at a time so blocked motion slides along a wall.
  for(let sub=0;sub<steps;sub++){
    p.x=clamp(p.x+x*scale/steps,b.width/2-b.body)
    for(const r of b.walls){
      const dx=r.w/2+b.body,dy=r.h/2+b.body
      if(Math.abs(p.y-r.y)<dy&&Math.abs(p.x-r.x)<dx)p.x=r.x+Math.sign(p.x-r.x)*dx
    }
    p.y=clamp(p.y+y*scale/steps,b.height/2-b.body)
    for(const r of b.walls){
      const dx=r.w/2+b.body,dy=r.h/2+b.body
      if(Math.abs(p.x-r.x)<dx&&Math.abs(p.y-r.y)<dy)p.y=r.y+Math.sign(p.y-r.y)*dy
    }
    points.push({...p})
  }
  points[steps]={x:round(p.x),y:round(p.y)}
  return points
}
export function move(u,vector,b){
  return path(u,vector,b)[steps]
}
export function validate(a){
  if(!Array.isArray(a)||a.length!==7||!Array.from(a).every(v=>
    Array.isArray(v)&&v.length===2&&Array.from(v).every(x=>Number.isFinite(x)&&Math.abs(x)<=1)))
    throw Error('请返回 7 组 [dx, dy]，每个分量在 -1 到 1 之间')
}
// First intersection of a moving point with a disk, in [0,1] of a substep.
// For two moving robots, use the motion of one relative to the other.
function entry(p,q,r){
  const c=p.x*p.x+p.y*p.y-r*r
  if(c<=1e-8)return 0
  const dx=q.x-p.x,dy=q.y-p.y
  const a=dx*dx+dy*dy,b=p.x*dx+p.y*dy
  if(b>=0||a===0)return Infinity
  const d=b*b-a*c
  if(d<0)return Infinity
  const time=c/(-b+Math.sqrt(d))
  return time<=1+1e-9?Math.min(time,1):Infinity
}
const relative=(p,c)=>({x:p.x-c.x,y:p.y-c.y})
const cents=value=>Math.round(value*100)
function bank(s,p){
  if(!p.u.carry)return
  const team=s.teams[p.t]
  team.score=(cents(team.score)+cents(p.u.carry))/100
  s.events.push({type:'bank',t:p.t,j:p.j,...p.base,value:p.u.carry})
  p.u.carry=0
}
function split(s,edges,at){
  // A simultaneous pile-up has one pool per connected component.
  const groups=new Map()
  for(const [a,b] of edges){
    const group=new Set([...(groups.get(a)||[a]),...(groups.get(b)||[b])])
    for(const p of group)groups.set(p,group)
  }
  for(const group of new Set(groups.values())){
    const members=[...group].sort((a,b)=>b.u.carry-a.u.carry)
    const total=members.reduce((n,p)=>n+cents(p.u.carry),0)
    if(!total)continue
    let x=0,y=0
    const shares=members.map((p,i)=>{
      const before=p.u.carry
      p.u.carry=(Math.floor(total/members.length)+Number(i<total%members.length))/100
      const point=at(p)
      x+=point.x;y+=point.y
      return {t:p.t,j:p.j,before,after:p.u.carry}
    })
    if(shares.some(m=>m.before!==m.after))
      s.events.push({type:'split',x:x/group.size,y:y/group.size,shares})
  }
}
function resolve(game,robots,sub){
  const {state:s,board:b,contacts,seed}=game
  const events=[]
  const schedule=(time,event)=>{
    if(time!==Infinity)events.push({time:Math.round(time*1e8),...event})
  }
  for(const p of robots){
    const start=p.path[sub],end=p.path[sub+1]
    const reaches=(target,r)=>entry(relative(start,target),relative(end,target),r)
    schedule(reaches(p.base,b.home),{home:p})
    for(const c of s.coins){
      if(Math.abs(c.x-start.x)>b.pickup+b.speed/steps)continue
      schedule(reaches(c,b.pickup),{coin:c,p})
    }
    for(const q of robots){
      if(p.t>=q.t)continue
      const id=p.id*32+q.id
      const from=relative(start,q.path[sub]),to=relative(end,q.path[sub+1])
      if(!contacts.has(id))schedule(entry(from,to,2*b.body),{pair:[p,q]})
      if(to.x*to.x+to.y*to.y<=(2*b.body)**2+1e-7)contacts.add(id)
      else contacts.delete(id)
    }
  }
  events.sort((a,b)=>a.time-b.time)
  for(let i=0;i<events.length;){
    const time=events[i].time/1e8,edges=[],claims=new Map()
    const at=p=>{
      const a=p.path[sub],z=p.path[sub+1]
      return {x:a.x+(z.x-a.x)*time,y:a.y+(z.y-a.y)*time}
    }
    let next=i
    for(;next<events.length&&events[next].time===events[i].time;next++){
      const {home,coin,p,pair}=events[next]
      if(home)bank(s,home)
      if(pair)edges.push(pair)
      if(coin&&s.coins.includes(coin)){
        if(!claims.has(coin))claims.set(coin,[])
        claims.get(coin).push(p)
      }
    }
    for(const [coin,group] of claims){
      const index=s.coins.indexOf(coin)
      const rng=random(seed^Math.imul(s.turn,0x9e3779b9)^index)
      const p=group[Math.floor(rng()*group.length)]
      p.u.carry=(cents(p.u.carry)+cents(coin.value))/100
      s.events.push({type:'take',t:p.t,j:p.j,...coin})
      s.coins.splice(index,1)
    }
    const deposit=p=>{
      if(p.u.carry&&dist(at(p),p.base)<=b.home+1e-6)bank(s,p)
    }
    for(const group of claims.values())for(const p of group)deposit(p)
    if(edges.length){
      split(s,edges,at)
      for(const pair of edges)for(const p of pair)deposit(p)
    }
    i=next
  }
}
export function step(game,actions,paths){
  const {board:b,state:s,seed}=game
  if(s.turn>=TURNS||!Array.isArray(actions)||actions.length!==s.teams.length)throw Error('回合或参赛数量无效')
  for(const a of actions)validate(a)
  s.turn++
  s.events=[]
  const robots=s.teams.flatMap((team,t)=>team.units.map((u,j)=>({
    t,j,u,id:t*7+j,base:b.bases[t],path:path(u,actions[t][j],b)
  })))
  if(paths)paths.push(robots.map(p=>p.path))
  for(let sub=0;sub<steps;sub++)resolve(game,robots,sub)
  for(const p of robots)Object.assign(p.u,p.path[steps])
  if(s.turn%wave===0&&s.turn<TURNS)refill(s,b,seed)
  return s
}
export function winners(s){
  const high=Math.max(...s.teams.map(t=>t.score))
  return s.teams.flatMap((t,i)=>t.score===high?[i]:[])
}
