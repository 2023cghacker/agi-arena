// 夺宝：派先锋抢中场的金堆，其他队员沿途收集。
function act(s,b,m){
  const home=b.bases[s.me], mine=s.teams[s.me].units
  const dist=(a,c)=>Math.hypot(a.x-c.x,a.y-c.y)
  const targets=s.coins.map(c=>({...c,taken:false}))
  return mine.map((u,j)=>{
    let goal=home, best=0
    const left=Math.min(b.wave-s.turn%b.wave,b.turns-s.turn)
    if(u.carry<2 && b.turns-s.turn>dist(u,home)/b.speed+3){
      for(const c of targets){
        const d=dist(u,c)
        if(c.taken||d>b.speed*left+b.pickup)continue
        const central=Math.abs(c.x)<=b.width/4&&Math.abs(c.y)<=b.height/4
        const value=(central&&j<4?3:1)*c.value**1.4/(55+d)
        if(value>best){best=value;goal=c}
      }
      if(best)(goal.r||goal).taken=true
      else if(!u.carry)goal={x:90*Math.cos(j),y:90*Math.sin(j)}
    }
    if(dist(u,goal)<1)return [0,0]
    const a=Math.atan2(goal.y-u.y,goal.x-u.x)
    const len=b.speed
    let score=Infinity,result=[0,0]
    for(let k=-6;k<=6;k++){
      const dx=Math.cos(a+k*.36)*len,dy=Math.sin(a+k*.36)*len
      const p={x:u.x+dx,y:u.y+dy}
      let cost=dist(p,goal)
      if(Math.abs(p.x)>b.width/2-b.body||Math.abs(p.y)>b.height/2-b.body)continue
      for(const r of b.walls){
        if(Math.abs(p.x-r.x)<r.w/2+b.body+1&&Math.abs(p.y-r.y)<r.h/2+b.body+1){
          cost+=150;break
        }
      }
      if(m[j]&&dist(m[j],p)<28)cost+=55
      if(cost<score){score=cost;result=[dx/b.speed,dy/b.speed]}
    }
    m[j]={x:u.x,y:u.y}
    return result
  })
}
