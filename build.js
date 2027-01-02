import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const bundle=async entry=>(await build({entryPoints:[entry+'.js'],bundle:true,platform:'browser',format:'iife',minify:true,write:false,external:['fs','path','crypto','module','node:*']})).outputFiles[0].text
const classic={worker:await bundle('worker'),bots:['spread','pack','gold'].map(x=>read('agents/'+x+'.js'))}
classic.games={}
classic.entries={}
for(const f of readdirSync('evolution/results').sort()){
  if(!/^v[1-3]-[012]{3}\.json$/.test(f))continue
  const game=JSON.parse(read('evolution/results/'+f))
  classic.games[f.slice(0,-5)]=game
  for(const name of game.names)classic.entries[name]=read('evolution/'+name.slice(0,-1)+'/v'+name.at(-1)+'.js')
}
const notices=['quickjs-emscripten-core','@jitl/quickjs-singlefile-cjs-release-sync']
  .map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE')).join('\n')
function pack(config,view,template,output){
  const js='/*!\n'+notices+'\n*/\nconst config='+JSON.stringify(config)+';'+view
  writeFileSync(output,read(template).replace('/*STYLE*/',()=>read('style.css')+(config===classic?'':read('gold/style.css'))).replace('/*GAME*/',()=>js.replace(/<\/script/gi,'<\\/script')))
}
pack(classic,await bundle('view'),'index.html','群落争夺-经典版.html')
const rush={worker:await bundle('gold/worker'),bots:['swift','duo','scout','rush'].map(x=>read('gold/'+x+'.js'))}
pack(rush,await bundle('gold/view'),'gold/index.html','AGI竞技场.html')
