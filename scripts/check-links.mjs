// Check public citations and venue links. Throttle each host and distinguish
// permanent failures from paywalls or publishers refusing automated requests.
import { readFileSync } from 'node:fs'
const meals = JSON.parse(readFileSync('src/data/meals.json','utf8'))
const urls = new Set(meals.flatMap(m=>m.sources.map(s=>s.url)))
for (const [,url] of readFileSync('src/lib/visits.ts','utf8').matchAll(/url: '([^']+)'/g)) urls.add(url)
const groups = new Map()
for (const value of urls) {
  const url = new URL(value)
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw Error(value)
  const group = groups.get(url.hostname) ?? []
  group.push(value)
  groups.set(url.hostname,group)
}
console.log(urls.size,'unique links')
if (!process.argv.includes('--validate-only')) {
  const queue = [...groups.values()]
  async function worker() {
    while (queue.length) for (const url of queue.pop()) {
      try {
        const request = method=>fetch(url,{method,signal:AbortSignal.timeout(12000),headers:{'User-Agent':'ObamaEats Link Check (support@obamaeats.com)'}})
        let res = await request('HEAD')
        if ([404,405,410,501].includes(res.status)) {
          res = await request('GET')
          await res.body?.cancel()
        }
        if (!res.ok) console.log(res.status,url)
        if ([404,410].includes(res.status)) process.exitCode=1
        if (res.status===429) break
      } catch { console.log('Unreachable',url) }
      await new Promise(r=>setTimeout(r,1000))
    }
  }
  await Promise.all(Array.from({length:6},worker))
}
