// 规划离自己最近的可用奖励，避免重复选点
function act(s,b,m){
  function dist(i,j){
    let [x,y]=b.cells[i], [u,v]=b.cells[j]
    return Math.max(Math.abs(x-u),Math.abs(y-v),Math.abs(x+y-u-v))
  }
  const taken=[], used=[]
  return s.teams[s.me].units.map(({at,wait},j)=>{
    if(wait)return 0
    let target, high=-Infinity, move=0
    for(let p of s.prizes){
      let v=p.points/(1+Math.max(p.wait+1,dist(at,p.at)))
        -(taken.includes(p.at)?35:0)
      if(v>high){high=v;target=p.at}
    }
    taken.push(target)
    high=-Infinity
    b.next[at].forEach((p,d)=>{
      const v=-dist(p,target)*4+(s.owner[p]===s.me?0:5)
        -(used.includes(p)?8:0)+(s.prizes.some(x=>!x.wait&&x.at===p)?25:0)
        +(j+d*5)%7/7
      if(v>high){high=v;move=d}
    })
    used.push(b.next[at][move])
    return move
  })
}
