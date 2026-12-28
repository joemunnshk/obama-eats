import fs from 'node:fs'
import {bufferGql,apiKey} from './client.mjs'

// Check actual statuses independently of the local create receipts.
const token=apiKey()
const ids=JSON.parse(fs.readFileSync(0,'utf8'))
const posts=[]
for(let i=0;i<ids.length;i+=8){
  const batch=ids.slice(i,i+8)
  const args=batch.map((_,n)=>'$id'+n+': PostId!').join(',')
  const fields=batch.map((_,n)=>'p'+n+':post(input:{id:$id'+n+'}){id status dueAt channelId}').join('\n')
  const variables=Object.fromEntries(batch.map((id,n)=>['id'+n,id]))
  const data=await bufferGql(token,'query Audit('+args+'){'+fields+'}',variables)
  posts.push(...Object.values(data))
}
console.log(JSON.stringify(posts))
