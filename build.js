import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const bundle=async entry=>(await build({entryPoints:[entry+'.js'],bundle:true,platform:'browser',format:'iife',minify:true,write:false,external:['fs','path','crypto','module','node:*']})).outputFiles[0].text
const config={worker:await bundle('worker'),bots:['spread','pack','gold'].map(x=>read('agents/'+x+'.js'))}
config.games={}
config.entries={}
for(const f of readdirSync('evolution/results').sort()){
  if(!/^v[1-3]-[012]{3}\.json$/.test(f))continue
  const game=JSON.parse(read('evolution/results/'+f))
  config.games[f.slice(0,-5)]=game
  for(const name of game.names)config.entries[name]=read('evolution/'+name.slice(0,-1)+'/v'+name.at(-1)+'.js')
}
const notices=['quickjs-emscripten-core','@jitl/quickjs-singlefile-cjs-release-sync']
  .map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE')).join('\n')
const js='/*!\n'+notices+'\n*/\nconst config='+JSON.stringify(config)+';'+await bundle('view')
writeFileSync('AGI竞技场.html',read('index.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*GAME*/',()=>js.replace(/<\/script/gi,'<\\/script')))
