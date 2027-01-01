import {start,step,board,TURNS,LIMIT} from './engine.js'
const $=id=>document.getElementById(id)
const colors=['#55e5cd','#ff896d','#ada1ff'], titles=['漫游者','赤焰军','寻宝家']
const ctx=$('map').getContext('2d'), graph=$('chart').getContext('2d')
ctx.scale(2,2);graph.scale(2,2)
const points=board.cells.map(([q,r])=>[390+Math.sqrt(3)*23*(q+r/2),285+34.5*r])
const bot=(code,i)=>({code,name:titles[i]})
let players=config.bots.map(bot), draft=[],tab=0, replay, frames=[],history=[], cursor=0,playing=false,speed=1
const rgb=(i,opacity)=>colors[i]+Math.round(opacity*255).toString(16).padStart(2,'0')
function polygon(n,r,angle){
  ctx.beginPath()
  for(let i=0;i<n;i++)ctx.lineTo(Math.cos(angle+i*2*Math.PI/n)*r,Math.sin(angle+i*2*Math.PI/n)*r)
  ctx.closePath()
}
function circle(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
}
function label(text,x,y,color,size){
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold '+size+'px Consolas,monospace';ctx.fillText(text,x,y)
}
function pawn(t,x,y,n,k){
  ctx.save();ctx.translate(x,y);ctx.scale(k,k)
  ctx.shadowColor=colors[t];ctx.shadowBlur=14
  circle(0,1,14,'#0e1928')
  ctx.shadowBlur=0
  circle(0,-1,12,colors[t])
  ctx.fillStyle='#102031';ctx.beginPath();ctx.roundRect(-8,-6,16,10,5);ctx.fill()
  for(let j of [-3,3])circle(j,-1,1.65,'#fff')
  if(n>1){circle(11,9,8,'#0b1421');label(n,11,9,'white',12)}
  ctx.restore()
}
function draw(){
  const turn=Math.floor(cursor),s=frames[turn]
  if(!s)return
  ctx.clearRect(0,0,780,570)
  for(let x=12;x<780;x+=20)for(let y=12;y<570;y+=20)circle(x,y,.7,'#7896c42a')
  const before=frames[Math.max(0,turn-1)],f=playing?Math.min(1,(cursor-turn)*1.9):1
  const frac=f*f*(3-2*f)
  for(const [i,[x,y]] of points.entries()){
    const t=s.owner[i]
    ctx.save();ctx.translate(x,y)
    polygon(6,21.7,Math.PI/6)
    ctx.fillStyle=t===-1?'#1c293b':rgb(t,0.28)
    ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=t===-1?'#354458':rgb(t,.55);ctx.stroke()
    if(before.owner[i]!==t&&t>=0){ctx.fillStyle=rgb(t,.35*(1-f));ctx.fill()}
    if(s.bases.includes(i)){
      const team=s.bases.indexOf(i)
      polygon(6,18,Math.PI/6);ctx.lineWidth=2.5;ctx.strokeStyle=colors[team];ctx.stroke()
      label('⌂',0,0,colors[team],22)
    }
    ctx.restore()
  }
  for(const p of s.prizes){
    const [x,y]=points[p.at],big=p.points===180,col=big?'#e5a0ff':'#ffda79'
    ctx.save();ctx.translate(x,y)
    if(!p.wait){
      ctx.shadowColor=col;ctx.shadowBlur=22
      if(big){
        ctx.scale(1,1.27);polygon(4,13,0);ctx.fillStyle=col;ctx.fill();polygon(4,7,0);ctx.fillStyle='#fff';ctx.fill()
      }else{
        circle(0,0,10,'#c67f24');circle(0,-1,9,col);circle(0,-1,6,'#eea732');label('✦',0,0,'#fffad6',12)
      }
    }else{
      circle(0,0,10,'#101a29');ctx.strokeStyle=col;ctx.lineWidth=2
      ctx.beginPath();ctx.arc(0,0,11,-Math.PI/2,Math.PI*(1.5-2*p.wait/(big?20:12)));ctx.stroke()
      label(p.wait,0,0,col,11)
    }
    ctx.restore()
  }
  const groups=new Map()
  s.teams.forEach((team,t)=>team.units.forEach(({at,wait},j)=>{
    if(wait)return
    const old=before.teams[t].units[j]
    const start=old.wait?at:old.at
    const key=t+'-'+at+'-'+(frac===1?at:start)
    if(!groups.has(key))groups.set(key,{t,start,at,n:0})
    groups.get(key).n++
  }))
  const offsets=new Map()
  for(const item of groups.values()){
    const all=offsets.get(item.at)||[];all.push(item);offsets.set(item.at,all)
  }
  for(const group of offsets.values())group.forEach(({t,start,at,n},i)=>{
    const [x,y]=points[start],[u,v]=points[at]
    const theta=i*2*Math.PI/group.length,spacing=group.length>1?10:0
    pawn(t,x+(u-x)*frac+Math.cos(theta)*spacing*frac,y+(v-y)*frac+Math.sin(theta)*spacing*frac,n,group.length>1?.64:1)
  })
  for(let k=0;k<=2&&turn>=k;k++){
    const age=(cursor-turn+k)/3
    for(const {type,at,t,points:value} of frames[turn-k].events){
      const [x,y]=points[at]
      ctx.save();ctx.globalAlpha=1-age
      ctx.lineWidth=2;ctx.strokeStyle=colors[t]
      ctx.beginPath();ctx.arc(x,y,14+age*25,0,Math.PI*2);ctx.stroke()
      ctx.shadowColor='#000';ctx.shadowBlur=5
      label(type==='spawn'?'↑':'+'+value,x,y-16-age*30,type==='prize'?'#ffe388':colors[t],15)
      ctx.restore()
    }
  }
  if(turn===TURNS){
    ctx.fillStyle='#050a13c9';ctx.fillRect(0,218,780,134)
    label(replay.winners.length>1?'并列获胜':'本局获胜',390,252,'#b1c5dd',17)
    label(replay.winners.map(i=>players[i].name).join(' · '),390,302,colors[replay.winners[0]],Math.min(32,600/(replay.winners.length*13)))
  }
}
function line(tag,cls,content){
  const elem=document.createElement(tag);elem.className=cls;elem.textContent=content;return elem
}
function update(){
  const k=Math.floor(cursor),s=frames[k]
  if(!s)return
  $('turn').textContent=String(k).padStart(3,'0');$('slider').value=k
  $('status').textContent=k===TURNS?'已结束':playing?'对战中':'已暂停'
  $('play').textContent=playing?'Ⅱ':'▶'
  const total=s.teams.reduce((a,t)=>a+t.score,0)
  $('count').textContent=players.length+' 个族群'
  $('alive').textContent=s.teams.reduce((n,t)=>n+t.units.filter(u=>!u.wait).length,0)+' / '+players.length*7+' 在场'
  $('ranks').replaceChildren()
  s.teams.forEach(({units,land,kills,score,bonus},i)=>{
    const box=line('div','team','')
    box.style.setProperty('--team',colors[i])
    box.innerHTML='<div class="line"><span class="avatar"></span><span class="teamname"></span><div class="grow"></div><strong>'+score.toLocaleString('en-US')+'</strong></div><div class="track"><div style="width:'+100*(total?score/total:0)+'%"></div></div><div class="stats"><span>在场 <b>'+units.filter(u=>!u.wait).length+'/7</b></span><span>领地 <b>'+land+'</b></span><span>击败 <b>'+kills+'</b></span><span>奖励 <b>'+bonus+'</b></span></div>'
    box.querySelector('.teamname').textContent=players[i].name
    $('ranks').append(box)
  })
  graph.clearRect(0,0,320,84)
  graph.strokeStyle='#283544';graph.lineWidth=1
  for(let y of [6,41,76]){graph.beginPath();graph.moveTo(0,y);graph.lineTo(320,y);graph.stroke()}
  const max=Math.max(300,...s.teams.map(t=>t.score))
  s.teams.forEach((team,i)=>{
    graph.strokeStyle=colors[i];graph.lineWidth=2;graph.beginPath()
    for(let j=0;j<=k;j++)graph.lineTo(318*j/TURNS,76-69*frames[j].teams[i].score/max)
    graph.stroke()
  })
  $('news').replaceChildren()
  for(let j=k;j>=0&&$('news').childElementCount<10;j--){
    for(const e of history[j]){
      const row=line('div','news','')
      row.append(line('small','',String(j).padStart(3,'0')))
      if(e.t!=null){
        const b=line('b','',players[e.t].name);b.style.color=colors[e.t];row.append(b)
      }
      row.append(' '+e.text);row.title=row.textContent;$('news').append(row)
    }
  }
}

function loadMatch(result,agents){
  replay=result;players=agents
  const state=start(players.length)
  frames=[structuredClone(state)]
  for(const a of result.actions)frames.push(structuredClone(step(state,a)))
  history=frames.map(s=>{
    const rows=s.events.map(e=>({t:e.t,text:e.type==='spawn'?'一名成员复活':e.type==='ko'?'击败 '+players[e.victim].name+'　+35':(e.points===180?'夺取中央水晶':'拾取金币')+'　+'+e.points}))
    if(!s.turn)rows.push({text:'族群出发，外围金币已刷新'})
    if(s.turn===TURNS)rows.unshift({text:'比赛结束 · '+result.winners.map(i=>players[i].name).join('、')+' 获胜'})
    if(s.turn&&frames[s.turn-1].prizes[0].wait===1)rows.unshift({text:'中央水晶出现　+180'})
    return rows
  })
  cursor=0;playing=true;update();draw()
}
function launch(agents){
  $('games').disabled=true
  $('run').disabled=true;$('edit').disabled=true;$('problem').textContent='裁判结算中…'
  const url=URL.createObjectURL(new Blob([config.worker],{type:'text/javascript'}))
  const worker=new Worker(url)
  const timeout=setTimeout(()=>done({error:'比赛超时，请简化策略'}),15000)
  function done({error,result}){
    worker.terminate();clearTimeout(timeout);URL.revokeObjectURL(url)
    $('games').disabled=false
    $('run').disabled=false;$('edit').disabled=false
    $('error').textContent='';$('problem').textContent=''
    if(error){$($('editor').open?'problem':'error').textContent=error;return}
    $('games').value=''
    $('editor').close();loadMatch(result,agents)
  }
  worker.onmessage=e=>done(e.data)
  worker.onerror=e=>done({error:e.message||'运行环境加载失败'})
  worker.postMessage(agents.map(a=>a.code))
}
function seek(value,go=false){
  if(!frames.length)return
  cursor=Math.max(0,Math.min(TURNS,value));playing=go;update();draw()
}
$('slider').oninput=e=>seek(+e.target.value)
$('again').onclick=()=>seek(0,true)
$('play').onclick=()=>seek(cursor>=TURNS?0:cursor,!playing)
$('back').onclick=()=>seek(Math.floor(cursor)-1)
$('forward').onclick=()=>seek(Math.floor(cursor)+1)
$('speed').onclick=()=>{speed=speed===4?.5:speed*2;$('speed').textContent=speed+'×'}
$('save').onclick=()=>{
  if(!replay)return
  const link=document.createElement('a')
  link.download='colony-replay.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify({...replay,names:players.map(p=>p.name),frames})],{type:'application/json'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function showTab(i){
  tab=i;$('tabs').replaceChildren()
  for(let j=0;j<+$('num').value;j++){
    const btn=line('button','','队伍 '+(j+1))
    btn.style.color=colors[j]
    if(i===j)btn.style.borderColor=colors[j]
    btn.onclick=()=>showTab(j);$('tabs').append(btn)
  }
  $('code').value=draft[i].code;$('name').value=draft[i].name;count()
}
const bytes=s=>new TextEncoder().encode(s).length
function count(){
  const n=bytes(draft[tab].code)
  $('bytes').textContent=n+' / 4096 字节';$('bytes').style.color=n>LIMIT?'#ff8866':''
}
$('name').oninput=e=>draft[tab].name=e.target.value
$('code').oninput=e=>{draft[tab].code=e.target.value;count()}
$('num').onchange=()=>showTab(0)
$('reset').onclick=()=>{draft[tab]=bot(config.bots[tab],tab);showTab(tab)}
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  if(file.size>LIMIT){$('problem').textContent='文件超过 4096 字节';return}
  const i=tab
  draft[i].code=new TextDecoder('utf-8',{ignoreBOM:true}).decode(await file.arrayBuffer())
  $('problem').textContent='';showTab(i)
}
$('run').onclick=()=>{
  const agents=structuredClone(draft.slice(0,+$('num').value))
  for(const [i,a] of agents.entries()){
    if(!a.name.trim()||!a.code.trim()||bytes(a.code)>LIMIT){
      showTab(i);$('problem').textContent='请填写队名和有效策略，最多 4096 字节';return
    }
  }
  launch(agents)
}
$('rulesBtn').onclick=()=>{seek(cursor);$('rules').showModal()}
$('edit').onclick=()=>{
  seek(cursor)
  draft=config.bots.map((code,i)=>({...players[i]||bot(code,i)}))
  $('num').value=players.length;$('problem').textContent=''
  showTab(0);$('editor').showModal()
}
$('readme').onclick=()=>{$('rules').close();$('edit').click();document.querySelector('details').open=true}
document.onkeydown=e=>{
  if(document.querySelector('dialog[open]')||['INPUT','BUTTON'].includes(e.target.tagName))return
  if(e.code==='Space'){e.preventDefault();$('play').click()}
  if(e.code==='ArrowRight')$('forward').click()
  if(e.code==='ArrowLeft')$('back').click()
}
let last=performance.now()
function loop(now){
  if(playing){
    const old=Math.floor(cursor)
    cursor=Math.min(TURNS,cursor+Math.min(100,now-last)*speed/410)
    if(cursor===TURNS)playing=false
    if(old!==Math.floor(cursor))update()
    draw()
  }
  last=now;requestAnimationFrame(loop)
}
const teamName=id=>({jade:'青岚',ember:'余烬',iris:'鸢尾'})[id.slice(0,-1)]
const samples=players
for(const [key,g] of Object.entries(config.games)){
  const label='第 '+key[1]+' 代 · '+g.names.map(teamName).join(' / ')
  $('games').add(new Option(label,key))
}
$('games').onchange=()=>{
  const game=config.games[$('games').value]
  if(!game){launch(samples);return}
  loadMatch(game,game.names.map(id=>({name:teamName(id),code:config.entries[id]})))
}
const first='v3-012'
if(config.games[first]){
  $('games').value=first
  $('games').onchange()
}else launch(players)
requestAnimationFrame(loop)
