import variant from '@jitl/quickjs-singlefile-cjs-release-sync'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'
import {create,observe,step,validate,winners,LIMIT,TURNS,VERSION} from './engine.js'

const init=newQuickJSWASMModuleFromVariant(variant.default||variant)
function player(module,src,index,board){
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
        if(!s||s.length>512)fail('请返回 7 组 [dx, dy]，分量范围为 -1 至 1')
        const result=JSON.parse(s)
        validate(result)
        return result
      }
    }finally{res.value.dispose()}
  }
  try{
    run(`"use strict";
      delete globalThis.Date; delete Math.random;
      const decide=((valid,finite)=>{
        const board=${JSON.stringify(board)};
        const memory={};
        const actFn=(()=>{
          ${src}
          return act;
        })();
        return (s)=>{
          const a=actFn(s,board,memory)
          if(!valid(a)||a.length!==7)return "";
          let out="[";
          for(let k=0;k<7;k++){
            const v=a[k];
            if(!valid(v)||v.length!==2)return "";
            const x=v[0], y=v[1];
            if(!finite(x)||!finite(y)||x>1||x< -1||y>1||y< -1)return "";
            out+=(k?",":"")+"["+x+","+y+"]"
          }
          return out+"]";
        };
      })(Array.isArray,Number.isFinite);`)
  }catch(e){vm.dispose();throw e}
  return {act:state=>run('decide('+state+')',true),dispose:()=>vm.dispose()}
}
export async function match(sources,seed=1,aspect=16/9){
  const game=create(sources.length,seed,aspect),s=game.state, module=await init, agents=[],actions=[]
  try{
    sources.forEach((code,i)=>agents.push(player(module,code,i,game.board)))
    while(s.turn<TURNS){
      const moves=agents.map((agent,me)=>{
        try{return agent.act(JSON.stringify(observe(game.board,s,me)))}
        catch(e){throw Error('第 '+(s.turn+1)+' 回合 · '+e.message)}
      })
      step(game,moves)
      actions.push(moves)
    }
    return {version:VERSION,seed,aspect,actions,teams:s.teams,winners:winners(s)}
  }finally{agents.forEach(a=>a.dispose())}
}
