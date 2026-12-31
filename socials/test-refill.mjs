// Isolate all receipts and replace the API transport. No live writes.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const root=fs.mkdtempSync(path.join(os.tmpdir(),'oe-refill-'))
const dir=path.join(root,'obama-eats/socials')
const write=(name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value))
const day='2030-01-01'
const calls=[]
const drafts=['x','extra'].map((slot,i)=>({slot,id:slot,channelId:'oe',status:'draft',
  dueAt:day+'T'+(18+i)+':00:00.000Z',assets:i?[]:[{source:'https://example.com/image'}],text:slot}))
const scheduled=Array.from({length:10},(_,i)=>({id:String(i),channelId:'oe',status:'scheduled',dueAt:'2029-12-20T12:00:00Z'}))
const candidates=drafts.map(({slot,id,dueAt})=>({day,slot,id,when:dueAt})).reverse()
const original=fs.readFileSync
let run=0
const check=()=>import(pathToFileURL(path.join(dir,'refill.mjs')).href+'?'+run++)
try{
  fs.mkdirSync(path.join(dir,'queue',day),{recursive:true})
  fs.mkdirSync(path.join(root,'social-desk'))
  fs.copyFileSync(new URL('./refill.mjs',import.meta.url),path.join(dir,'refill.mjs'))
  fs.writeFileSync(path.join(dir,'client.mjs'),'export const apiKey=()=>"",bufferGql=globalThis.fake')
  write('config.json',{mode:'buffer-draft',organizationId:'org',channels:{x:'oe'},refillX:true})
  for(const post of drafts)write('queue/'+day+'/'+post.slot+'.json',{mode:'buffer-draft',post,refill:{...post,suggestion:"Try @venue"}})
  fs.readFileSync=(file,...args)=>file===0?JSON.stringify(candidates):original(file,...args)
  globalThis.fake=async(_,query,{input})=>{
    if(!input)return {channels:[{id:'oe',service:'twitter',name:'ObamaEatsDotCom'}],
      posts:{edges:[...scheduled,...drafts].map(node=>({node})),pageInfo:{hasNextPage:false}}}
    assert.equal(input.text,input.id==='x'?'Try @venue':'extra')
    calls.push(input.id)
    assert.equal(input.saveToDraft,false)
    assert.equal(input.mode,'customScheduled')
    const post=drafts.find(p=>p.id===input.id)
    assert.equal(input.dueAt,post.dueAt)
    post.status='scheduled'
    return {editPost:{post}}
  }
  await check()
  assert.deepEqual(calls,[])
  scheduled.pop()
  write('../../social-desk/private.json',{x:{rejected:true}})
  write('queue/native-x.json',{extra:drafts[1].dueAt})
  await check()
  assert.deepEqual(calls,[])
  write('../../social-desk/private.json',{x:{approvedTag:'Try @venue',tagTime:drafts[0].dueAt}})
  write('queue/native-x.json',{})
  await check()
  await check()
  assert.deepEqual(calls,['x'])
  scheduled.pop()
  drafts[1].text='manual edit'
  await check()
  assert.deepEqual(calls,['x'])
  drafts[1].text='extra'
  await check()
  assert.deepEqual(calls,['x','extra'])
  console.log('Refill checks passed')
}finally{
  fs.readFileSync=original
  fs.rmSync(root,{recursive:true,force:true})
}
