// 先占对手的地，尽量分散行走
function act(s,b,m){
  const used=[]
  return s.teams[s.me].units.map(({at,wait},j)=>{
    if(wait)return 0
    let best=-Infinity, move=0
    b.next[at].forEach((p,d)=>{
      const score=(s.owner[p]===s.me?0:s.owner[p]<0?5:8)
        + b.near[p].filter(i=>s.owner[i]!==s.me).length
        - (used.includes(p)?20:0)
        + (s.prizes.some(x=>!x.wait&&x.at===p)?20:0)
        + ((d*17+j*31+s.turn*11)%13)/13
      if(score>best){best=score;move=d}
    })
    used.push(b.next[at][move])
    return move
  })
}
