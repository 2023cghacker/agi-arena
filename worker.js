import {match} from './judge.js'
onmessage=async e=>{
  try{postMessage({result:await match(e.data)})}
  catch(err){postMessage({error:err.message})}
}
