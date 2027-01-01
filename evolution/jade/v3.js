function act(s,b,m){
 const M=s.me,U=s.teams[M].units,N=b.near,O=s.owner,C=b.cells,
 D=m.d??=C.map(([x,y])=>C.map(([q,r])=>Math.max(Math.abs(q-x),Math.abs(r-y),Math.abs(q+r-x-y)))),
 zero=()=>C.map(()=>0), F=zero(),taken=zero(),risk=zero(),peak=zero(),
 kills=C.map(()=>Array(9).fill(0)),block=zero(),bait=zero()
 for(let p of s.prizes)if(!p.wait)bait[p.at]=p.points>100?11:6
 s.teams.forEach(({units},t)=>{
  if(t===M)return
  let p=zero(),m=zero()
  for(let u of units)if(!u.wait){
   let z=N[u.at].reduce((x,c)=>x+1+bait[c],0)
   for(let c of N[u.at]){
    let p1=(1+bait[c])/z
    block[c]+=p1
    for(let a of N[c])p[a]+=p1
   }
   for(let a=0;a<C.length;a++)if(D[a][u.at]<=2)m[a]++
  }
  for(let a=0;a<C.length;a++){
   risk[a]=Math.max(risk[a],p[a])
   peak[a]=Math.max(peak[a],m[a])
  }
  for(let u of units)if(!u.wait){
   let z=N[u.at].reduce((x,c)=>x+1+bait[c],0)
   for(let c of N[u.at])if(D[c][s.bases[t]]>1){
    let strength=1+p[c]-N[u.at].reduce((x,a)=>x+(D[c][a]<2?1+bait[a]:0),0)/z
    for(let f=2;f<=7;f++)kills[c][f]+=110*(1+bait[c])/z*Math.min(1,Math.max(0,f-strength-.13))
   }
  }
 })
 let val=O.map(t=>(t===M?0:t<0?18:21+s.teams[t].land*.105)*Math.min(1,(120-s.turn)/17))
 let field=val.map((v,c)=>N[c].reduce((a,x)=>a+val[x],0)*.105)
 let path=field.map((v,c)=>N[c].reduce((a,x)=>a+field[x],0)*.14)
 let pos=U.map(u=>u.wait?-1:u.at),ans=U.map(()=>0)
 function add(c,k){
  if(c<0)return
  taken[c]+=k
  for(let a of N[c])F[a]+=k
 }
 let stale=m.stale??=zero()
 for(let c=0;c<C.length;c++)stale[c]=pos.includes(c)?stale[c]+1:0
 for(let i=0;i<7;i++){
  let c=pos[i]
  if(stale[c]>=3){
   let best=-1e6
   for(let a of N[c])if(a!==c){
    let v=val[a]+field[a]+path[a]-stale[a]*3+D[c][84]-D[a][84]
    if(v>best){best=v;pos[i]=a}
   }
  }
  add(pos[i],1)
 }
 function loss(c,f){
  if(f>=peak[c]||D[c][s.bases[M]]<2)return 0
  return Math.min(115,25+52*Math.max(0,risk[c]+.77-f)+9*(peak[c]-f-1))
 }
 for(let pass=0;pass<3;pass++)for(let j=0;j<7;j++){
  let i=(j+pass*3+s.turn)%7
  if(pos[i]<0)continue
  add(pos[i],-1)
  pos[i]=-1
  let goals=s.prizes.map(({at,points,wait})=>{
   let reward=c=>{
    let d=D[c][at]
    if(d+s.turn>119||wait+s.turn>119)return 0
    return points*(points>100?1.8:1.28)/(1+wait*.7+1.2*Math.max(0,d-wait)+.2*d)
   }
   let best=0
   for(let c of pos)if(c>=0)best=Math.max(best,reward(c))
   return c=>Math.max(0,reward(c)-best)
  })
  let best=-1e6
  b.next[U[i].at].forEach((c,d)=>{
   let score=(taken[c]?-14*taken[c]:val[c]*(1-.53*Math.min(1,block[c]))+field[c]+path[c])-Math.min(65,stale[c]*7)-loss(c,F[c]+1)
   for(let g of goals)score+=g(c)*(bait[c]&&peak[c]>F[c]+1?.8:1)
   for(let a of N[c]){
    let f=F[a]
    score+=kills[a][f+1]-kills[a][f]+taken[a]*(loss(a,f)-loss(a,f+1))
    if(taken[a])score+=peak[a]?3.5:-.45
   }
   if(score>best){best=score;ans[i]=d}
  })
  pos[i]=b.next[U[i].at][ans[i]]
  add(pos[i],1)
 }
 return ans
}
