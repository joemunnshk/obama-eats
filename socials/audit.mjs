import fs from 'node:fs'
import {bufferGql,apiKey} from './client.mjs'

// Check actual statuses independently of the local create receipts.
const token=apiKey()
const wanted=new Set(JSON.parse(fs.readFileSync(0,'utf8')))
const {organizationId}=JSON.parse(fs.readFileSync(new URL('./config.json',import.meta.url),'utf8'))
// Read the recent window once. A large draft backlog can push a receipt off page one.
const recent=await bufferGql(token,`query Recent($org:OrganizationId!){
  posts(first:50,input:{organizationId:$org,filter:{status:[draft,scheduled,sent,sending,error,needs_approval]}}){
    edges{node{id status dueAt channelId}}
  }
}`,{org:organizationId})
const posts=recent.posts.edges.map(edge=>edge.node).filter(post=>wanted.delete(post.id))
const ids=[...wanted]
for(let i=0;i<ids.length;i+=8){
  const batch=ids.slice(i,i+8)
  const args=batch.map((_,n)=>'$id'+n+': PostId!').join(',')
  const fields=batch.map((_,n)=>'p'+n+':post(input:{id:$id'+n+'}){id status dueAt channelId}').join('\n')
  const variables=Object.fromEntries(batch.map((id,n)=>['id'+n,id]))
  const data=await bufferGql(token,'query Audit('+args+'){'+fields+'}',variables)
  posts.push(...Object.values(data))
}
console.log(JSON.stringify(posts))
