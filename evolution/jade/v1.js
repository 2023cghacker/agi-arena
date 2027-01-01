function act(s,b,m){
 const M=s.me,U=s.teams[M].units,N=b.near,O=s.owner,C=b.cells,
 D=m.d??=C.map(([x,y])=>C.map(([q,r])=>Math.max(Math.abs(q-x),Math.abs(r-y),Math.abs(q+r-x-y)))),
 zero=()=>C.map(()=>0), F=zero(),taken=zero(),risk=zero(),peak=zero(),
 kills=C.map(()=>Array(9).fill(0)),block=zero()
 s.teams.forEach(({units},t)=>{
  if(t===M)return
  let p=zero(),m=zero()
  for(let u of units)if(!u.wait){
   for(let c of N[u.at]){
    block[c]+=.16
    for(let a of N[c])p[a]+=1/N[u.at].length
   }
   for(let a=0;a<C.length;a++)if(D[a][u.at]<=2)m[a]++
  }
  for(let a=0;a<C.length;a++){
   risk[a]=Math.max(risk[a],p[a])
   peak[a]=Math.max(peak[a],m[a])
  }
  for(let u of units)if(!u.wait){
   for(let c of N[u.at])if(D[c][s.bases[t]]>1){
    let strength=1+p[c]-N[u.at].filter(a=>D[c][a]<2).length/N[u.at].length
    for(let f=2;f<=7;f++)kills[c][f]+=85/N[u.at].length*Math.min(1,Math.max(0,f-strength-.13))
   }
  }
 })
 let val=O.map(t=>t===M?0:t<0?17:24)
 let field=val.map((v,c)=>N[c].reduce((a,x)=>a+val[x],0)*.084)
 let pos=U.map(u=>u.wait?-1:u.at),ans=U.map(()=>0)
 function add(c,k){
  if(c<0)return
  taken[c]+=k
  for(let a of N[c])F[a]+=k
 }
 pos.forEach(c=>add(c,1))
 function loss(c,f){
  if(f>=peak[c]||D[c][s.bases[M]]<2)return 0
  return Math.min(115,19+48*Math.max(0,risk[c]+.77-f)+9*(peak[c]-f-1))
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
    return points*1.45/(1+Math.max(wait,d)+.36*Math.max(0,d-1)+.35*Math.min(d,wait))
   }
   let best=0
   for(let c of pos)if(c>=0)best=Math.max(best,reward(c))
   return c=>Math.max(0,reward(c)-best)
  })
  let best=-1e6
  b.next[U[i].at].forEach((c,d)=>{
   let score=(taken[c]?-4:val[c]*(1-.53*Math.min(1,block[c]))+field[c])-loss(c,F[c]+1)
   for(let g of goals)score+=g(c)
   for(let a of N[c]){
    let f=F[a]
    score+=kills[a][f+1]-kills[a][f]+taken[a]*(loss(a,f)-loss(a,f+1))
    if(taken[a])score+=peak[a]?2:-.45
   }
   if(score>best){best=score;ans[i]=d}
  })
  pos[i]=b.next[U[i].at][ans[i]]
  add(pos[i],1)
 }
 return ans
}
