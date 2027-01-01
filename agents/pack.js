// 两组队员轮流向不同目标推进，沿路夺地
function act(s,b,m){
  function dist(i,j){
    let [x,y]=b.cells[i], [u,v]=b.cells[j]
    return Math.max(Math.abs(x-u),Math.abs(y-v),Math.abs(x+y-u-v))
  }
  const used=[]
  return s.teams[s.me].units.map(({at,wait},j)=>{
    if(wait)return 0
    const group=j<4?0:1
    const phase=Math.floor(s.turn/6)
    const dest=s.prizes[group===0&&s.prizes[0].wait<=4?0:1+(phase+group*3+4)%6].at
    let best=-Infinity, move=0
    b.next[at].forEach((p,d)=>{
      let score=-dist(p,dest)*3.5+(s.owner[p]===s.me?0:4)
        + (s.prizes.some(x=>x.at===p&&!x.wait)?12:0)
        - (used.includes(p)?7:0)
        + ((j+3*d+s.turn)%7)/7
      if(score>best){best=score;move=d}
    })
    used.push(b.next[at][move])
    return move
  })
}
