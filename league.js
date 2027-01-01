import {match} from './judge.js'
import {readFileSync} from 'node:fs'
const paths=process.argv.slice(2)
if(!paths.length)paths.push('agents/spread.js','agents/pack.js','agents/gold.js')
try{
  const result=await match(paths.map(p=>readFileSync(p,'utf8')))
  console.log(JSON.stringify({paths,...result}))
}catch(e){console.error(e.message);process.exitCode=1}
