import {execFileSync} from 'node:child_process'
const BUFFER_API = 'https://api.buffer.com'
export async function bufferGql(token, query, variables = {}) {
  // Retry reads only. A timed out mutation may already have created the post.
  const attempts=query.trimStart().startsWith('query ') ? 3 : 1
  for(let attempt=1;attempt<=attempts;attempt++){
    try{
      return await request(token,query,variables)
    }catch(error){
      if(attempt===attempts)throw error
      await new Promise(resolve=>setTimeout(resolve,attempt*1200))
    }
  }
}

async function request(token,query,variables){
  const res = await fetch(BUFFER_API, {
    method: 'POST', signal: AbortSignal.timeout(query.trimStart().startsWith('query ')?11000:45000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  })
  if(!res.ok)throw Error('Buffer HTTP '+res.status)
  const json = await res.json()
  if (json.errors?.length) {
    throw new Error(`Buffer GraphQL error (${res.status}): ${JSON.stringify(json.errors || json)}`)
  }
  return json.data
}

export function apiKey(){
  // Never inherit a sibling project's generic Buffer credentials.
  const token = process.env.OBAMAEATS_BUFFER_API_KEY?.trim() || execFileSync('/usr/bin/security', [
    'find-generic-password', '-s', 'ObamaEats-Buffer-API', '-a', 'support@obamaeats.com', '-w'
  ], {encoding:'utf8'}).trim()
  if (!token) throw new Error('Missing Obama Eats API key')
  return token
}
