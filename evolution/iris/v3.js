function act(s,b,m){
 const {near,next,cells}=b,{teams,me,owner,prizes,bases}=s,U=teams[me].units
 const zero=()=>cells.map(()=>0),table=()=>cells.map(()=>[1,0,0,0,0,0,0,0])
 const threat=zero(),danger=table().map(p=>p.fill(1)),kill=zero(),loot=zero(),focus=zero(),value=zero()
 const dist=(x,y)=>{
   let a=cells[x][0]-cells[y][0],c=cells[x][1]-cells[y][1]
   return (Math.abs(a)+Math.abs(c)+Math.abs(a+c))/2
 }
 for(let p of prizes)if(!p.wait)loot[p.at]=p.points
 for(let t=0;t<teams.length;t++)if(t!=me){
   let hit=zero(),prob=table()
   for(let u of teams[t].units)if(!u.wait){
     let N=near[u.at],mass={},sum=0
     for(let x of N)sum+=mass[x]=(x==u.at?.3:owner[x]==t?1:3)+loot[x]*.24
     let cover={}
     for(let x of N){
       let w=mass[x]/sum
       hit[x]+=w
       for(let y of near[x])cover[y]=(cover[y]||0)+w
     }
     for(let y in cover){
       let r=cover[y],p=prob[y]
       for(let j=7;j>=1;j--)p[j]+=r*(p[j-1]-p[j])
       p[0]*=1-r
     }
   }
   for(let x in prob){
     let p=prob[x],z=0
     for(let j=1;j<=7;j++)if(p[j]>0)threat[x]=Math.max(threat[x],j)
     for(let j=0;j<=7;j++){
       z+=p[j]
       danger[x][j]*=z
     }
     if(!near[bases[t]].includes(+x))kill[x]+=hit[x]
   }
 }
 for(let x of near[bases[me]]){danger[x].fill(1);threat[x]=0}
 let moves=U.map(()=>0),count=zero(),power=zero()
 for(let u of U)if(!u.wait){
   count[u.at]++
   for(let x of near[u.at])power[x]++
 }
 let field=owner.map(t=>t==me?0:t<0?1:1.15)
 let area=field.map((v,i)=>v-.38*kill[i])
 for(let n=0;n<5;n++){
   area=near.map((N,i)=>{
     let v=0
     for(let x of N)v+=area[x]
     return v/N.length
   })
 }
 for(let i=0;i<169;i++){
   let q=0
   for(let y of near[i])q+=field[y]
   value[i]=field[i]*Math.min(22,120-s.turn)+loot[i]+q*1.25+area[i]*30-Math.min(10,kill[i]*11)
   for(let p of prizes){
     let d=dist(i,p.at)
     if(d<=7&&p.wait<=d+1&&p.wait+s.turn<120)
       focus[i]=Math.max(focus[i],p.points*.76/(Math.max(d,p.wait)+1))
   }
 }
 function cost(x,n){
   return threat[x]>n?18+155*(1-danger[x][n]):0
 }
 function marginal(x){
   let d=0
   for(let y of near[x]){
     let h=power[y],p=danger[y]
     if(count[y])d+=(cost(y,h)-cost(y,h+1))*count[y]
     if(h)d+=kill[y]*(h==1?p[2]:p[h+1]-p[h])*14
   }
   let safe=danger[x][power[x]+1]
   return d-power[x]*1.65-cost(x,power[x]+1)+(count[x]?0:value[x]*safe)+focus[x]/(count[x]*3+1)
 }
 for(let r=0;r<4;r++)for(let i=0;i<7;i++){
   let u=U[i]
   if(u.wait)continue
   let N=next[u.at],old=N[moves[i]]
   count[old]--
   for(let x of near[old])power[x]--
   let best=-1e9
   for(let j=0;j<7;j++){
     let d=marginal(N[j])-(N[j]==u.at?8:0)
     if(m.last&&m.last[i]==N[j])d-=5
     if(m.dir&&m.dir[i]==j)d+=2
     if(d>best){best=d;moves[i]=j}
   }
   let x=N[moves[i]]
   count[x]++
   for(let y of near[x])power[y]++
 }
 m.last=U.map(u=>u.at)
 m.dir=moves
 return moves
}
