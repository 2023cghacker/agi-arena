import {readFileSync} from 'node:fs'
import {match} from './judge.js'
const files=process.argv.slice(2)
const seed=files[0]==='--seed'?Number(files.splice(0,2)[1]):1
if(!files.length)files.push(...['swift','duo','scout','rush'].map(x=>'gold/'+x+'.js'))
try{
  console.log(JSON.stringify({files,...await match(files.map(f=>readFileSync(f,'utf8')),seed)}))
}catch(e){console.error(e.message);process.exitCode=1}
