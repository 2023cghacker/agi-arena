function act(s,b,m){
 let {me,teams,owner,turn,prizes,bases}=s,{near,next,cells}=b
 let dist=(i,j)=>{
   let x=cells[i][0]-cells[j][0],y=cells[i][1]-cells[j][1]
   return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))
 }
 let zeros=()=>Array(169).fill(0),danger=zeros(),risk=zeros(),hunt=zeros()
 for(let t=0;t<teams.length;t++)if(t!=me){
   let mass=zeros(),power=zeros(),reach=zeros()
   for(let u of teams[t].units)if(!u.wait){
     let ns=near[u.at],z=0
     let w=ns.map(i=>{
       let v=owner[i]==t?1:owner[i]<0?4:6
       for(let p of prizes)if(p.at==i&&!p.wait)v+=40
       z+=v
       return v
     })
     for(let j=0;j<ns.length;j++){
       let i=ns[j],a=w[j]/z
       mass[i]+=a
       for(let k of near[i])power[k]+=a
     }
     for(let i of near[u.at])for(let k of near[i])reach[k]+=.19
   }
   for(let i=0;i<169;i++){
     if(!near[bases[me]].includes(i)){
       danger[i]=Math.max(danger[i],power[i])
       risk[i]=Math.max(risk[i],reach[i])
     }
     if(mass[i]&&!near[bases[t]].includes(i))hunt[i]+=mass[i]/(1+.48*power[i])
   }
 }
 let value=zeros(),bonus=zeros(),count=zeros(),support=zeros(),U=teams[me].units
 let tile=owner.map(t=>t==me?0:t<0?12:19)
 let a=U.map(()=>0),pos=U.map(u=>u.wait?-1:u.at)
 for(let x of pos)if(x>=0){
   count[x]++
   for(let k of near[x])support[k]++
   for(let i of near[x])if(!value[i]){
     let v=.01
     for(let k of near[i]){
       v+=tile[k]*.13+hunt[k]*17
       for(let h of near[k])v+=tile[h]*.017
     }
     value[i]=v
     for(let p of prizes){
       let d=dist(i,p.at),q=p.points
       if(!d&&!p.wait)tile[i]+=q*.91
       if(d<=6)bonus[i]=Math.max(bonus[i],q*.58/(1+d+.85*Math.max(0,p.wait-d)))
     }
   }
 }
 let safe=(i,n)=>-58*Math.min(1,Math.max(0,danger[i]-.52*n))
    -19*Math.min(1,Math.max(0,risk[i]-.51*n)) + (n>=2?2:0)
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
       let v=value[i]+safe(i,support[i]+1)+(count[i]?-8:tile[i])+bonus[i]/(1+count[i])
       for(let k of near[i])if(count[k])v+=count[k]*(safe(k,support[k]+1)-safe(k,support[k]))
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
