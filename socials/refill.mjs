import fs from 'node:fs'
import {apiKey, bufferGql} from './client.mjs'

const read = file => JSON.parse(fs.readFileSync(new URL(file,import.meta.url),'utf8'))
const optional = file => fs.existsSync(new URL(file,import.meta.url)) ? read(file) : {}
const {organizationId,channels,mode,refillX} = read('./config.json')
if(mode !== 'buffer-draft' || refillX !== true) throw Error('Refill disabled')
const token = apiKey()
const candidates = JSON.parse(fs.readFileSync(0,'utf8')).sort((a,b)=>a.when.localeCompare(b.when))
const active = new Map()
let after = null
do {
  const result = await bufferGql(token,`query Queue($org:OrganizationId!, $after:String){
    channels(input:{organizationId:$org}){id service name}
    posts(first:50,after:$after,input:{organizationId:$org,filter:{status:[scheduled,sending,draft]}}){
      edges{node{id status channelId dueAt text assets{source}}}
      pageInfo{hasNextPage endCursor}
    }
  }`,{org:organizationId,after})
  if(!result.channels.some(c=>c.service==='twitter' && c.id===channels.x && /^@?obamaeats(?:dotcom|_com)$/i.test(c.name)))
    throw Error('Incorrect Obama Eats channel')
  for(const {node} of result.posts.edges) if(node.channelId===channels.x) active.set(node.id,node)
  after = result.posts.pageInfo.hasNextPage ? result.posts.pageInfo.endCursor : null
} while(after)

const scheduled = [...active.values()].filter(p=>p.status!=='draft')
const busy = new Set(scheduled.map(p=>Date.parse(p.dueAt)))
let free = Math.max(0,10-scheduled.length)
const media = p => p.assets.map(a=>a.source.split('?')[0])
const issues = []
for(const {day,slot,when,id} of candidates){
  if(!/^\d{4}-\d\d-\d\d$/.test(day) || !['x','extra'].includes(slot)) throw Error('Invalid slot')
  const file = './queue/'+day+'/'+slot+'.json'
  const receipt = read(file)
  const {post,refill} = receipt
  if(!refill) continue
  if(receipt.mode!=='buffer-draft' || post.id!==id || refill.channelId!==channels.x ||
     refill.dueAt!==when || post.dueAt!==when || post.status!=='draft') throw Error('Invalid refill receipt')
  const decision=optional('../../social-desk/private.json')[id]
  if(Object.hasOwn(optional('./queue/native-x.json'),id) || decision?.rejected) continue
  const live = active.get(id)
  if(!live) continue // Delivery audit handles missing, failed and sent posts.
  if(live.status==='draft'){
    if(Date.parse(when)<=Date.now()+60000) continue
    if(live.text!==refill.text || live.dueAt!==when || live.assets.length!==(slot==='x'?1:0) ||
       JSON.stringify(media(live))!==JSON.stringify(media(post)) || busy.has(Date.parse(when))){
      issues.push(day+' '+slot+' changed or conflicts with another post. Review in Buffer.')
      continue
    }
    if(!free) continue
    const approved=refill.suggestion && decision?.approvedTag===refill.suggestion && decision?.tagTime===when
    const input={id,text:approved?refill.suggestion:live.text,dueAt:when,mode:'customScheduled',schedulingType:'automatic',saveToDraft:false}
    const {editPost}=await bufferGql(token,`mutation Schedule($input:EditPostInput!){
      editPost(input:$input){... on PostActionSuccess{post{id status dueAt}} ... on MutationError{message}}
    }`,{input})
    if(editPost.message?.includes('Scheduled posts limit reached')) break
    const saved=editPost.post
    if(saved?.id!==id || saved.status!=='scheduled' || saved.dueAt!==when) throw Error(editPost.message || 'Verify Buffer schedule')
    free--
    busy.add(Date.parse(when))
    console.error('Scheduled Obama Eats',day,slot,when)
  }
  // Consume the opt-in even if Joe scheduled it manually. Never requeue a later cancellation.
  delete receipt.refill
  const tmp=new URL(file+'.tmp',import.meta.url)
  fs.writeFileSync(tmp,JSON.stringify(receipt,null,2))
  fs.renameSync(tmp,new URL(file,import.meta.url))
}
console.log(JSON.stringify(issues))
