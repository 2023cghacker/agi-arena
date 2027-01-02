import {create,step,patchAt,visibility,TURNS,LIMIT} from './engine.js'
const $=id=>document.getElementById(id)
const colors=['#55e5cd','#ff896d','#ada1ff','#80c9ff'], titles=['逐风','截锋','飞梭','破晓']
const ctx=$('map').getContext('2d')
let board
const bot=(code,i)=>({code,name:titles[i]})
let players=config.bots.map(bot), draft=[],tab=0, replay, frames=[], paths=[], cursor=0,playing=false,speed=1
const rgb=(i,opacity)=>colors[i]+Math.round(opacity*255).toString(16).padStart(2,'0')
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
const scale=.8
const X=p=>p.x*scale,Y=p=>p.y*scale
let spectator=-1
const background=document.createElement('canvas')
function resize(){
  if(!board)return
  const map=$('map'), density=window.devicePixelRatio||1
  map.width=background.width=Math.round(map.clientWidth*density)
  map.height=background.height=Math.round(map.clientHeight*density)
  const w=board.width*scale,h=board.height*scale
  const zoom=Math.min(map.width/w,map.height/h)
  ctx.setTransform(zoom,0,0,zoom,map.width/2,map.height/2)
  const g=background.getContext('2d')
  g.setTransform(ctx.getTransform())
  g.beginPath();g.rect(-w/2,-h/2,w,h);g.clip()
  const water=g.createRadialGradient(0,0,0,0,0,Math.hypot(w,h)/2)
  water.addColorStop(0,'#1a3c49');water.addColorStop(1,'#102332')
  g.fillStyle=water;g.fillRect(-w/2,-h/2,w,h)
  g.fillStyle='#9ee6da23'
  for(let i=1;i<640;i++)g.fillRect(w*((i*.618034)%1-.5),h*((i*i*.414214)%1-.5),1.4,1.4)
  g.scale(scale,scale)
  const rect=(p,dy,inset,r,color)=>{
    g.beginPath();g.roundRect(p.x-p.w/2+inset,p.y-p.h/2+dy+inset,p.w-inset*2,p.h-inset*2,r)
    g.fillStyle=color;g.fill()
  }
  for(const p of board.grass){
    rect(p,3,-2,14,'#0b252b');rect(p,0,0,13,'#388567');rect(p,0,2,11,'#21634f')
    g.lineCap='round';g.lineWidth=2.5
    for(let i=0;i<48;i++){
      const x=p.x+(i*.618%1-.5)*(p.w-14),y=p.y+(i*i*.3317%1-.5)*(p.h-16)
      g.strokeStyle=['#65c48699','#449e72','#164f47'][i%3]
      g.beginPath();g.moveTo(x-3,y-2);g.lineTo(x,y+2);g.lineTo(x+3,y-5);g.stroke()
    }
  }
  for(const [dy,inset,color] of [[4,-2,'#0a1c28'],[2,0,'#374e61'],[0,0,'#8aa2b3'],[1,2,'#597084']]){
    for(const p of board.walls)rect(p,dy,inset,4,color)
  }
  draw()
}
function draw(){
  const k=Math.floor(cursor),s=frames[k]
  if(!s)return
  const sight=frame=>spectator<0?()=>true:visibility(board,frame,spectator)
  // Use the same swept substeps as the referee, including wall slides.
  const fraction=cursor-k
  const position=(u,t,j)=>{
    if(!fraction)return u
    const path=paths[k][t*7+j],offset=fraction*(path.length-1)
    const i=Math.floor(offset),a=path[i],z=path[i+1],f=offset-i
    return {x:a.x+(z.x-a.x)*f,y:a.y+(z.y-a.y)*f}
  }
  const scene={teams:s.teams.map((team,t)=>({units:team.units.map((u,j)=>position(u,t,j))}))}
  const visible=sight(scene)
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,background.width,background.height)
  ctx.drawImage(background,0,0);ctx.restore()
  if(spectator>=0)for(const p of board.grass){
    ctx.beginPath();ctx.roundRect(X(p)-p.w*scale/2,Y(p)-p.h*scale/2,p.w*scale,p.h*scale,10)
    if(visible(p)){ctx.strokeStyle=colors[spectator];ctx.lineWidth=2;ctx.stroke()}
    else{ctx.fillStyle='#001c23a6';ctx.fill()}
  }
  board.bases.forEach((p,i)=>{
    ctx.save();ctx.translate(X(p),Y(p))
    circle(0,0,board.home*scale,rgb(i,.15))
    ctx.strokeStyle=rgb(i,.8);ctx.lineWidth=1.5;ctx.stroke()
    ctx.fillStyle=colors[i];ctx.beginPath()
    ctx.moveTo(-12,-1);ctx.lineTo(0,-12);ctx.lineTo(12,-1)
    ctx.lineTo(9,-1);ctx.lineTo(9,9);ctx.lineTo(3,9);ctx.lineTo(3,2)
    ctx.lineTo(-3,2);ctx.lineTo(-3,9);ctx.lineTo(-9,9);ctx.lineTo(-9,-1)
    ctx.closePath();ctx.fill();ctx.restore()
  })
  const coin=(x,y,r)=>{
    circle(x,y+1.7,r+.7,'#895023');circle(x,y,r,'#ffdf73');circle(x,y,r*.72,'#f6ae26')
    ctx.fillStyle='#ffec97';ctx.fillRect(x-1,y-r*.45,2,r*.9)
  }
  for(const p of s.coins){
    if(!visible(p))continue
    ctx.save();ctx.translate(X(p),Y(p))
    if(spectator<0&&patchAt(board,p))ctx.globalAlpha=.55
    if(p.value===8){
      ctx.shadowColor='#ffa933';ctx.shadowBlur=26
      circle(0,0,18,'#ffc34538')
      ctx.fillStyle='#ffcc55';ctx.beginPath();ctx.roundRect(-12,-9,24,18,4);ctx.fill()
      ctx.fillStyle='#b55c20';ctx.fillRect(-9,-6,18,12);ctx.fillStyle='#ffe589';ctx.fillRect(-12,-2,24,3);ctx.fillRect(-3,-2,6,6)
    }else if(p.value===3){
      circle(0,0,14,'#ffba2925');coin(-4,3,5.9);coin(4,3,5.9);coin(0,-4,5.9)
    }else coin(0,0,5.7)
    ctx.restore()
  }
  const stacks=new Map()
  const recent=frames.slice(Math.max(0,k-3),k+1).reverse().map(sight)
  s.teams.forEach((team,t)=>team.units.forEach((u,j)=>{
    const p=scene.teams[t].units[j]
    if(!visible(p))return
    const x=X(p),y=Y(p)
    ctx.beginPath();ctx.moveTo(x,y)
    for(let a=0;a<recent.length;a++){
      const point=frames[k-a].teams[t].units[j]
      if(!recent[a](point))break
      ctx.lineTo(X(point),Y(point))
    }
    ctx.lineWidth=2;ctx.strokeStyle=rgb(t,.28);ctx.stroke()
    const key=[Math.round(x),Math.round(y),t].join()
    if(!stacks.has(key))stacks.set(key,{x,y,t,n:0,carry:0,alpha:spectator<0&&patchAt(board,p) ? .55 : 1})
    stacks.get(key).n++
    stacks.get(key).carry+=u.carry
  }))
  for(const {x,y,t,n,alpha} of stacks.values()){
    ctx.globalAlpha=alpha; pawn(t,x,y,n,1)
  }
  for(const {x,y,carry,alpha} of stacks.values()){
    ctx.globalAlpha=alpha
    if(!carry)continue
    const value=String(Math.round(100*carry)/100)
    const w=10+value.length*6.6
    const y0=y<28-board.height*scale/2?y+20:y-20
    ctx.fillStyle='#ffda70';ctx.beginPath();ctx.roundRect(x-w/2,y0-6.5,w,13,6);ctx.fill()
    label(value,x,y0+.5,'#362207',11)
  }
  ctx.globalAlpha=1
  for(let j=0;j<2&&j<=k;j++){
    for(const e of frames[k-j].events){
      if(e.type==='wave'||(spectator>=0&&(e.type==='split'||e.t!==spectator||!visible(e)||!recent[j](e))))continue
      const split=e.type==='split',bank=e.type==='bank'
      const age=(j+cursor-k)/2
      ctx.save();ctx.globalAlpha=1-age
      ctx.beginPath();ctx.arc(X(e),Y(e),14+18*age,0,Math.PI*2)
      ctx.strokeStyle=split?'#ffb96d':colors[e.t];ctx.lineWidth=split?2.5:1.5;ctx.stroke()
      ctx.shadowColor='#000';ctx.shadowBlur=4
      if(bank||split)label(split?'平分':'+'+e.value,X(e),Y(e)-30-16*age,split?'#ffbd88':'#ffdf79',14)
      ctx.restore()
    }
  }
  const turn=k
  if(turn===TURNS){
    ctx.fillStyle='#050a13c9';ctx.beginPath();ctx.roundRect(-235,-67,470,134,20);ctx.fill()
    label(replay.winners.length>1?'并列获胜':'本局获胜',0,-33,'#b1c5dd',17)
    label(replay.winners.map(i=>players[i].name).join(' · '),0,17,colors[replay.winners[0]],Math.min(32,420/(replay.winners.length*14)))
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
  $('wave').textContent=k>=110?'最后一波':'第 '+(1+Math.floor(k/10))+' 波 · '+(10-k%10)+' 回合后刷新'
  const order=s.teams.map((team,i)=>i).sort((a,b)=>s.teams[b].score-s.teams[a].score)
  $('vision').textContent=spectator===-1?'全图':players[spectator].name+'视角'
  $('ranks').replaceChildren(...order.map(i=>{
    const row=line('button','team','')
    row.setAttribute('aria-pressed',String(spectator===i))
    row.onclick=()=>{spectator=spectator===i?-1:i;update();draw()}
    row.style.setProperty('--team',colors[i])
    row.title=spectator===i?'返回全图':'切换到'+players[i].name+'视角'
    row.append(line('span','avatar',''),line('span','teamname',players[i].name),line('strong','',s.teams[i].score))
    return row
  }))
}

function loadMatch(result,agents){
  replay=result;players=agents
  spectator=-1
  const game=create(players.length,result.seed,result.aspect)
  board=game.board
  $('seedInfo').textContent='地图 #'+result.seed
  paths=[]
  frames=[structuredClone(game.state)]
  for(const a of result.actions)frames.push(structuredClone(step(game,a,paths)))
  cursor=0;playing=true;update();screen(true)
}
function launch(agents,seed){
  if(!Number.isInteger(seed)||seed<0||seed>4294967295){
    $('problem').textContent='请填写 0 至 4294967295 的整数地图编号';return
  }
  $('status').textContent='计算中'
  $('notice').textContent='正在计算对战…'
  for(const id of ['demo','start','guide','api','resume','home','shuffle'])$(id).disabled=true
  $('run').disabled=true;$('edit').disabled=true;$('problem').textContent='裁判结算中…'
  const url=URL.createObjectURL(new Blob([config.worker],{type:'text/javascript'}))
  const worker=new Worker(url)
  const timeout=setTimeout(()=>done({error:'比赛超时，请简化策略'}),15000)
  function done({error,result}){
    worker.terminate();clearTimeout(timeout);URL.revokeObjectURL(url)
    $('notice').textContent=''
    for(const id of ['demo','start','guide','api','resume','home','shuffle'])$(id).disabled=false
    $('run').disabled=false;$('edit').disabled=false
    $('error').textContent='';$('problem').textContent=''
    if(error){
      if(frames.length)update()
      else $('status').textContent='计算失败'
      $($('editor').open?'problem':$('lobby').hidden?'error':'notice').textContent=error
      return
    }

    $('editor').close();record(result,agents);loadMatch(result,agents)
  }
  worker.onmessage=e=>done(e.data)
  worker.onerror=e=>done({error:e.message||'运行环境加载失败'})
  worker.postMessage({sources:agents.map(a=>a.code),seed,aspect:window.innerWidth/Math.max(1,window.innerHeight)})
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
  link.download='gold-'+replay.seed+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify({...replay,board,names:players.map(p=>p.name),frames})],{type:'application/json'}))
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
  const files=Array.from(e.target.files)
  e.target.value=''
  if(!files.length)return
  const [file]=files,i=tab
  if(files.length!==1||!/[.]js$/i.test(file.name)){
    $('problem').textContent='每个席位只接受一个 .js 文件';return
  }
  if(file.size>LIMIT){$('problem').textContent='文件超过 4096 字节';return}
  $('run').disabled=true
  try{
    const code=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(!code.trim())throw Error()
    draft[i]={code,name:file.name.slice(0,-3).trim().slice(0,12)||titles[i]}
    $('problem').textContent='';showTab(i)
  }catch{$('problem').textContent='请上传非空的 UTF-8 JavaScript 文件'}
  finally{$('run').disabled=false}
}
$('run').onclick=()=>{
  const agents=structuredClone(draft.slice(0,+$('num').value))
  for(const [i,a] of agents.entries()){
    if(!a.name.trim()||!a.code.trim()||bytes(a.code)>LIMIT){
      showTab(i);$('problem').textContent='请填写队名和有效策略，最多 4096 字节';return
    }
  }
  for(const a of agents)a.name=a.name.trim()
  if(new Set(agents.map(a=>a.name)).size!==agents.length){
    $('problem').textContent='请给每支队伍设置不同的名字';return
  }
  launch(agents,Number.parseFloat($('seed').value))
}
$('rulesBtn').onclick=()=>{seek(cursor);$('rules').showModal()}
$('edit').onclick=()=>{
  seek(cursor)
  draft=config.bots.map((code,i)=>({...players[i]||bot(code,i)}))
  $('seed').value=replay?.seed??randomSeed()
  $('num').value=players.length;$('problem').textContent=''
  showTab(0);$('editor').showModal()
}
$('readme').onclick=()=>{$('rules').close();$('edit').click();document.querySelector('details').open=true}
function menu(open){
  $('options').hidden=!open
  $('more').setAttribute('aria-expanded',String(open))
}
$('more').onclick=()=>menu($('options').hidden)
document.addEventListener('click',e=>{
  if(!$('more').contains(e.target))menu(false)
})
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{
    $('error').textContent='当前窗口无法切换全屏'
  }
}
document.addEventListener('fullscreenchange',()=>{
  $('full').title=document.fullscreenElement?'退出全屏':'全屏'
  $('full').setAttribute('aria-label',$('full').title)
})
window.addEventListener('resize',resize)
document.onkeydown=e=>{
  if(e.key==='Escape')menu(false)
  if(!$('lobby').hidden||document.querySelector('dialog[open]')||['INPUT','BUTTON'].includes(e.target.tagName))return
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
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%1000000
$('shuffle').onclick=()=>{seek(cursor);launch(players,randomSeed())}
const storageKey='agi-arena:rush5:standings'
let standings=[]
const standing=(name,seat)=>({name,seat,games:0,wins:0,total:0})
try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(Array.isArray(saved))standings=saved
}catch{$('saved').textContent='仅本次会话'}
function renderStandings(){
  const rows=standings.slice()
  titles.forEach((name,i)=>{
    if(!rows.some(r=>r.name===name))rows.push(standing(name,i))
  })
  const average=r=>r.games?r.total/r.games:-1
  rows.sort((a,b)=>average(b)-average(a)||b.wins-a.wins)
  $('leaders').replaceChildren(...rows.map((r,i)=>{
    const row=line('div','standing','')
    const name=line('span','','')
    name.append(line('i','avatar',''),r.name)
    row.style.setProperty('--team',colors[r.seat])
    row.append(line('span','',r.games?String(i+1).padStart(2,'0'):'—'),name,
      line('span','',r.games),line('span','',r.wins),line('strong','',r.games?average(r).toFixed(2):'—'))
    return row
  }))
}
function record(result,agents){
  agents.forEach(({name},seat)=>{
    let entry=standings.find(r=>r.name===name)
    if(!entry){entry=standing(name,seat);standings.push(entry)}
    entry.games++
    entry.wins+=Number(result.winners.includes(seat))
    entry.total+=result.teams[seat].score
  })
  try{localStorage.setItem(storageKey,JSON.stringify(standings))}
  catch{$('saved').textContent='仅本次会话'}
  renderStandings()
}
function screen(match){
  $('lobby').hidden=match
  document.querySelector('main').hidden=!match
  $('resume').hidden=!replay
  if(match)resize()
}
$('home').onclick=()=>{seek(cursor);screen(false)}
$('resume').onclick=()=>{screen(true);seek(cursor,cursor<TURNS)}
$('guide').onclick=()=>$('rules').showModal()
$('api').onclick=()=>{$('edit').click();$('spec').open=true;$('spec').scrollIntoView()}
$('start').onclick=()=>$('edit').click()
$('demo').onclick=()=>launch(config.bots.map(bot),randomSeed())
$('template').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([config.bots[0]],{type:'text/javascript'}))
  a.download='agent.js';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
renderStandings()
requestAnimationFrame(loop)
