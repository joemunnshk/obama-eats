// Exercise the publisher in an isolated checkout with a simulated Buffer API.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

Date.now = () => Date.parse('2026-12-27T18:00:00Z')
const here = path.dirname(fileURLToPath(import.meta.url))
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'oe-buffer-'))
const folder = path.join(root,'socials')
const day = fs.readdirSync(path.join(here,'queue')).find(x=>/^\d{4}-\d{2}-\d{2}$/.test(x))
assert(day,'Prepare a local bundle before running this test')
const bundle = path.join(folder,'queue',day)
const posts = []
let uploads = 0
let xHandle = 'ObamaEatsDotCom'
const channels = {x:'1',instagram:'2',youtube:'3'}
global.fetch = async (url, opts) => {
  assert.equal(opts.headers.Authorization,'Bearer local-test')
  if (url === 'https://uploads.buffer.com/uploads')
    return new Response(null,{headers:{location:'/uploads/test'}})
  if (opts.method === 'PATCH') return Response.json({id:String(++uploads)})
  assert.equal(url,'https://api.buffer.com')
  const {query,variables} = JSON.parse(opts.body)
  if (query.includes('query Channels')) return Response.json({data:{channels:
    ['twitter','instagram','youtube'].map((service,i)=>({service,id:String(i+1),name:service==='twitter'?xHandle:'Obama Eats Archive'}))}})
  posts.push(variables.input)
  return Response.json({data:{createPost:{post:{id:String(posts.length),status:'draft',dueAt:variables.input.dueAt}}}})
}
try {
  fs.mkdirSync(bundle,{recursive:true})
  for(const item of ['.social-venv','src','public']) fs.symlinkSync(path.join(here,'..',item),path.join(root,item))
  for(const item of ['daily.py','occasions.py','mentions.py','client.mjs','stories.json','render.py','publish.mjs']) fs.copyFileSync(path.join(here,item),path.join(folder,item))
  for(const item of fs.readdirSync(path.join(here,'queue',day))) {
    if(!['extra.json','x.json','instagram.json','youtube.json'].includes(item))
      fs.copyFileSync(path.join(here,'queue',day,item),path.join(bundle,item))
  }
  process.argv[2]=bundle
  process.env.BUFFER_API_KEY='other-account'
  process.env.OBAMAEATS_BUFFER_API_KEY='local-test'
  const run = n => import(pathToFileURL(path.join(folder,'publish.mjs')).href+'?run='+n)
  const configure = (youtubeEnabled = false, instagramEnabled = false) => fs.writeFileSync(path.join(folder,'config.json'),
    JSON.stringify({mode:'buffer-draft',instagramEnabled,youtubeEnabled,channels,organizationId:'test'}))
  // Exercise both slot counts regardless of the weekday of the local fixture.
  const prepare = date => {
    const target = path.join(folder,'queue',date)
    if (target !== bundle) fs.cpSync(bundle,target,{recursive:true})
    execFileSync(path.join(root,'.social-venv/bin/python'),['-c',`
import daily as d
p=d.QUEUE/'${date}'
b=d.json.loads((p/'brief.json').read_text())
b['day']=p.name
b['id']='2016-05-23-bun-cha-huong-lien'
b['meal']=dict(d.entries())[b['id']]
d.write(p/'brief.json',b)
d.write(p/'copy.json',d.compose(p.name,b['id'],b['meal']))
d.write(p/'fact-check.json',d.hashes(p))
`],{cwd:folder})
    process.argv[2]=target
  }
  prepare('2026-12-28')
  prepare('2026-12-29')
  configure()
  await run(0)
  xHandle='ObamaEatsDotCom'
  await run('retry')
  xHandle='@ObamaEatsDotCom'
  assert.deepEqual(posts.map(p=>p.assets.length),[1,0])
  assert(posts.every(p=>p.saveToDraft && p.channelId===channels.x))
  assert(posts.every(p=>p.mode==='customScheduled'))
  assert.deepEqual(posts.map(p=>p.dueAt),['2026-12-29T18:00:00.000Z','2026-12-30T00:00:00.000Z'])
  assert(posts[1].text.includes('/city/chicago/'))
  posts.length=0
  uploads=0
  process.argv[2]=path.join(folder,'queue','2026-12-28')
  await run(1)
  assert.deepEqual(posts.map(p=>p.assets.length),[1])
  configure(false,true)
  await run(2)
  assert.deepEqual(posts.map(p=>p.assets.length),[1,4])
  assert.equal(uploads,5)
  configure(true,true)
  await run(4)
  assert.deepEqual(posts.map(p=>p.assets.length),[1,4,1])
  assert(posts.every(p=>p.saveToDraft))
  assert.equal(uploads,6)
  channels.x='other'
  configure()
  await assert.rejects(run(3),/incorrect Obama Eats channel/)
  channels.x='1'
  configure()
  prepare('2026-12-27')
  fs.rmSync(path.join(process.argv[2],'x.json'),{force:true})
  await assert.rejects(run(5),/Expired/)
  console.log('Simulated Buffer drafts, retry and channel guard passed')
} finally {
  fs.rmSync(root,{recursive:true,force:true})
}
