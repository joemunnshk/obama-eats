import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import {bufferGql,apiKey} from './client.mjs'
const BUFFER_UPLOADS = 'https://uploads.buffer.com/uploads'
async function uploadMediaToBuffer(token, organizationId, filePath, mimeType = 'image/png') {
  const bytes = fs.readFileSync(filePath)
  const filename = path.basename(filePath)
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64')
  const metadata = [
    `filename ${b64(filename)}`,
    `filetype ${b64(mimeType)}`,
    `organizationId ${b64(organizationId)}`,
  ].join(',')

  const createRes = await fetch(BUFFER_UPLOADS, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(bytes.length),
      'Upload-Metadata': metadata,
    },
  })
  if (!createRes.ok) {
    throw new Error(`Buffer upload init failed (${createRes.status}): ${await createRes.text()}`)
  }

  const loc = createRes.headers.get('location')
  if (!loc) throw new Error('Buffer upload init missing Location header.')
  const patchUrl = loc.startsWith('http') ? loc : `https://uploads.buffer.com${loc}`
  if (new URL(patchUrl).origin !== "https://uploads.buffer.com") throw new Error("Unexpected upload host")

  const patchRes = await fetch(patchUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Tus-Resumable': '1.0.0',
      'Upload-Offset': '0',
      'Content-Type': 'application/offset+octet-stream',
    },
    body: bytes,
  })
  if (!patchRes.ok) {
    throw new Error(`Buffer upload PATCH failed (${patchRes.status}): ${await patchRes.text()}`)
  }
  const uploaded = await patchRes.json()
  if (!uploaded?.id) {
    throw new Error(`Buffer upload did not return an asset id: ${JSON.stringify(uploaded)}`)
  }
  return uploaded.id
}

async function createBufferPost(token, input) {
  const query = `
    mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
            status
            dueAt
            assets { source }
          }
        }
        ... on MutationError {
          message
        }
      }
    }
  `
  const data = await bufferGql(token, query, { input })
  const result = data.createPost
  if (result?.message) {
    throw new Error(`Buffer createPost error: ${result.message}`)
  }
  return result.post
}

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const { mode, refillX, organizationId, channels, instagramEnabled, youtubeEnabled } = read(new URL('./config.json', import.meta.url))
if (mode === 'dry-run') {
  console.log('Local draft only')
  process.exit(0)
}
if (!['buffer-draft','auto'].includes(mode) || !organizationId)
  throw new Error('Check Buffer mode and organization')

const dir = path.resolve(process.argv[2])
const here = fileURLToPath(new URL('.',import.meta.url))
if (path.dirname(dir) !== path.join(here,'queue')) throw new Error('Expected a daily queue directory')
const times = JSON.parse(execFileSync(path.join(here,'../.social-venv/bin/python'),[path.join(here,'daily.py'),path.basename(dir),'--check']))
const file = name => path.join(dir, name)
const {meal, day} = read(file('brief.json'))
const copy = read(file('copy.json'))
const token=apiKey()
const data = await bufferGql(token, `query Channels($input: ChannelsInput!) {
  channels(input: $input) { id name service }
}`, {input:{organizationId}})
const services = {x:'twitter'}
if (instagramEnabled === true) services.instagram = 'instagram'
if (youtubeEnabled === true) services.youtube = 'youtube'
// Buffer may cache the previous handle. Require the same channel ID and service for both names.
for (const [key, service] of Object.entries(services)) {
  if (!data.channels.some(c => c.id === channels[key] && c.service === service &&
      (key === 'x' ? /^@?obamaeats(?:dotcom|_com)$/i.test(c.name) :
        /^obamaeats(archive)?$/.test(c.name.toLowerCase().replace(/[@ _]/g,'')))))
    throw new Error('Missing or incorrect Obama Eats channel for ' + key)
}

// The additional X post is text and a link, separate from the daily photo.
const slots = Object.keys(services)
if (copy.extra) slots.push('extra')
for (const key of slots) {
  const receipt = file(key+'.json')
  if (fs.existsSync(receipt)) {
    const prior = read(receipt)
    if (prior.mode !== mode || !prior.post?.id) throw new Error('Check existing Buffer submission for '+day+' '+key)
    continue
  }
  const dueAt = times[key === 'extra' ? 'extra' : 'meal']
  if (!(Date.parse(dueAt) > Date.now())) throw Error('Expired '+day+' '+key+' slot. No catch-up posting.')
  const input = {dueAt,channelId:channels[key==='extra'?'x':key], schedulingType:'automatic', mode:'customScheduled',
    needsApproval:false, saveToDraft:mode==='buffer-draft', assets:[]}
  if (key==='extra') {
    input.text = copy.extra
  } else if (key==='youtube') {
    const {title, description} = copy.youtube
    input.text = description
    input.metadata = {youtube:{title,type:'short',categoryId:'24',madeForKids:false}}
    const id = await uploadMediaToBuffer(token,organizationId,file('short.mp4'),'video/mp4')
    input.assets.push({video:{id,metadata:{title}}})
  } else {
    // Only human-reviewed drafts get venue mentions. Never tag in auto mode.
    input.text = input.saveToDraft && !(key==='x' && refillX===true) ? execFileSync(path.join(here,'../.social-venv/bin/python'),
      [path.join(here,'mentions.py'),dir,key],{encoding:'utf8',timeout:18000}) : copy[key]
    const ig = key==='instagram'
    if (ig) input.metadata = {instagram:{type:'post',shouldShareToFeed:true}}
    const alt = [meal.venue+'. '+copy.photo,meal.ordered,meal.note,copy.end+' '+copy.invite+' '+copy.destination]
    for (const [i,name] of (ig ? ['ig-1.png','ig-2.png','ig-3.png','ig-4.png'] : ['x.png']).entries()) {
      const id = await uploadMediaToBuffer(token,organizationId,file(name))
      input.assets.push({image:{id,metadata:{altText:alt[i].slice(0,990)}}})
    }
  }
  if (Date.parse(dueAt) <= Date.now()) throw Error('Slot expired during upload')
  let suggestion
  if(refillX && input.saveToDraft && ['x','extra'].includes(key)){
    const tagged=execFileSync(path.join(here,'../.social-venv/bin/python'),
      [path.join(here,'mentions.py'),dir,key],{encoding:'utf8',timeout:18000})
    if(tagged!==input.text) suggestion=tagged
  }
  // Stop on ambiguous failures instead of submitting twice.
  fs.writeFileSync(receipt,JSON.stringify({mode,pending:true}),{flag:'wx'})
  const post = await createBufferPost(token,input)
  if (!post?.id) throw new Error('Check Buffer submission')
  // Opt in only new, generated X drafts. Existing and manual drafts stay untouched.
  const refill = refillX === true && input.saveToDraft && ['x','extra'].includes(key)
    ? {text:input.text,channelId:input.channelId,dueAt,suggestion} : undefined
  fs.writeFileSync(receipt,JSON.stringify({mode,post,refill},null,2))
  if (post.status !== (input.saveToDraft?'draft':'scheduled') || Date.parse(post.dueAt)!==Date.parse(dueAt))
    throw Error('Check Buffer status and time for '+day+' '+key)
}
