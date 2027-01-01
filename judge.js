import variant from '@jitl/quickjs-singlefile-cjs-release-sync'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'
import {start,step,validate,winners,board,LIMIT,TURNS,VERSION} from './engine.js'

const init=newQuickJSWASMModuleFromVariant(variant.default||variant)
function player(module,src,index){
  const fail=why=>{throw Error('Agent '+(index+1)+' · '+why)}
  if(typeof src!=='string'||new TextEncoder().encode(src).length>LIMIT)fail('限 4096 字节')
  const vm=module.newContext()
  let budget,deadline
  vm.runtime.setMemoryLimit(8*1024*1024)
  vm.runtime.setMaxStackSize(256*1024)
  vm.runtime.setInterruptHandler(()=>--budget<0||Date.now()>deadline)
  function run(code,output=false){
    budget=60
    deadline=Date.now()+150
    const res=vm.evalCode(code)
    if(res.error){
      res.error.dispose()
      fail(budget<0||Date.now()>deadline?'超出计算预算':'语法、运行或内存错误')
    }
    try{
      if(output){
        if(vm.typeof(res.value)!=='string')fail('动作格式错误')
        const s=vm.getString(res.value)
        if(!/^[0-6]{7}$/.test(s))fail('act 应返回 7 个 0–6 的整数')
        return [...s].map(Number)
      }
    }finally{res.value.dispose()}
  }
  try{
    run(`"use strict";
      delete globalThis.Date; delete Math.random;
      const decide=((valid,integer)=>{
        const board=${JSON.stringify(board)};
        const memory={};
        const actFn=(()=>{
          ${src}
          return act;
        })();
        return (s)=>{
          const a=actFn(s,board,memory)
          if(!valid(a)||a.length!==7)return "";
          let out="";
          for(let k=0;k<7;k++){
            const v=a[k];
            if(!integer(v)||v<0||v>6)return "";
            out+=v
          }
          return out;
        };
      })(Array.isArray,Number.isInteger);`)
  }catch(e){vm.dispose();throw e}
  return {act:state=>run('decide('+state+')',true),dispose:()=>vm.dispose()}
}
export async function match(sources){
  const s=start(sources.length), module=await init, agents=[],actions=[]
  try{
    sources.forEach((code,i)=>agents.push(player(module,code,i)))
    while(s.turn<TURNS){
      const snapshot=JSON.stringify(s)
      const moves=agents.map((agent,me)=>{
        try{return agent.act('{"me":'+me+','+snapshot.slice(1))}
        catch(e){throw Error('第 '+(s.turn+1)+' 回合 · '+e.message)}
      })
      step(s,moves)
      actions.push(moves)
    }
    return {version:VERSION,actions,teams:s.teams,winners:winners(s)}
  }finally{agents.forEach(a=>a.dispose())}
}
