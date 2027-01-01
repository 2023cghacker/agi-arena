function act(s,b,m){
 let {me,teams,owner,turn,prizes,bases}=s,{near,next,cells}=b
 let dist=(i,j)=>{
   let x=cells[i][0]-cells[j][0],y=cells[i][1]-cells[j][1]
   return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))
 }
 let zeros=()=>Array(169).fill(0),safe=zeros().map(()=>Array(9).fill(0)),hunt=safe.map(r=>r.slice()),threat=zeros()
 for(let t=0;t<teams.length;t++)if(t!=me){
   let P=safe.map(()=>[1]),H=safe.map(()=>[0]),reach=zeros()
   for(let u of teams[t].units)if(!u.wait){
     let ns=near[u.at],z=0,f=zeros(),g=zeros(),ids=[]
     let w=ns.map(i=>{
       let v=owner[i]==t?1:owner[i]<0?4:6
       for(let p of prizes)if(p.at==i&&!p.wait)v+=40
       z+=v
       return v
     })
     for(let j=0;j<ns.length;j++){
       let i=ns[j],a=w[j]/z
       g[i]=a
       for(let k of near[i]){
         if(!f[k])ids.push(k)
         f[k]+=a
       }
     }
     for(let i of ids){
       let p=P[i],h=H[i],a=f[i],x=g[i]
       if(a<.999)a+=.08*(1-a)
       for(let k=++reach[i];k>0;k--){
         h[k]=(h[k]||0)*(1-a)+a*h[k-1]+x*p[k-1]
         p[k]=(p[k]||0)*(1-a)+a*p[k-1]
       }
       p[0]*=1-a
     }
   }
   for(let i=0;i<169;i++){
     let q=0
     threat[i]=Math.max(threat[i],reach[i])
     for(let n=reach[i];n>=1;n--){
       if(!near[bases[me]].includes(i)&&n>1)safe[i][n-1]-=77*(q+=P[i][n])+3
       if(!near[bases[t]].includes(i))hunt[i][n]+=48*H[i][n]
     }
   }
 }
 let value=zeros(),bonus=zeros(),count=zeros(),support=zeros(),U=teams[me].units
 let tile=owner.map(t=>t==me?0:t<0?19:29)
 let front=tile.slice()
 for(let r=0;r<4;r++)front=front.map((v,i)=>Math.max(v,.78*Math.max(...near[i].map(k=>front[k]))))
 let a=U.map(()=>0),pos=U.map(u=>u.wait?-1:u.at)
 for(let x of pos)if(x>=0){
   count[x]++
   for(let k of near[x])support[k]++
   for(let i of near[x])if(!value[i]){
     let v=.01+front[i]*.45
     for(let k of near[i]){
       v+=tile[k]*.137+hunt[k][1]*.06
       for(let h of near[k])v+=tile[h]*.012
     }
     value[i]=v
     for(let p of prizes){
       let d=dist(i,p.at),q=p.points
       if(!d&&!p.wait)tile[i]+=q*.8
       if(d<=6)bonus[i]=Math.max(bonus[i],q*.57/(1+d+1.75*Math.max(0,p.wait-d)))
     }
   }
 }
 for(let i=0;i<169;i++)for(let n=2;n<=7;n++)safe[i][n]+=1+(threat[i]?2:0)
 for(let r=0;r<3;r++){
   let change=0
   for(let j=0;j<7;j++){
     let x=pos[j]
     if(x<0)continue
     count[x]--
     for(let k of near[x])support[k]--
     let best=-1e5
     for(let d=0;d<7;d++){
       let i=next[U[j].at][d]
       let v=value[i]-(i==U[j].at?4:0)+safe[i][support[i]+1]+(count[i]?-22:tile[i])+bonus[i]/(1+count[i])
       for(let k of near[i]){
         let n=support[k]
         v+=hunt[k][n]-count[k]*1.65+count[k]*(safe[k][n+1]-safe[k][n])
       }
       if(v>best){best=v;pos[j]=i;a[j]=d}
     }
     if(pos[j]!=x)change++
     count[pos[j]]++
     for(let k of near[pos[j]])support[k]++
   }
   if(!change)break
 }
 return a
}
