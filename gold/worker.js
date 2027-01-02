import {match} from './judge.js'
onmessage=async ({data})=>{
  try{postMessage({result:await match(data.sources,data.seed,data.aspect)})}
  catch(e){postMessage({error:e.message})}
}
