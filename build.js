import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const bundle=async entry=>(await build({entryPoints:[entry+'.js'],bundle:true,platform:'browser',format:'iife',minify:true,write:false,external:['fs','path','crypto','module','node:*']})).outputFiles[0].text
const config={worker:await bundle('worker'),bots:['spread','pack','gold'].map(x=>read('agents/'+x+'.js'))}
const notices=['quickjs-emscripten-core','@jitl/quickjs-singlefile-cjs-release-sync']
  .map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE')).join('\n')
const js='/*!\n'+notices+'\n*/\nconst config='+JSON.stringify(config)+';'+await bundle('view')
writeFileSync('AGI竞技场.html',read('index.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*GAME*/',()=>js.replace(/<\/script/gi,'<\\/script')))
