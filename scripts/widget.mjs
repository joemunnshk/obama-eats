import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
const vite = await createServer({mode:'app',logLevel:'error',server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
try {
  const {CALENDAR} = await vite.ssrLoadModule('/src/lib/birthday.ts')
  const {message} = await vite.ssrLoadModule('/src/app/daily.ts')
  const data = Object.fromEntries(CALENDAR.map(day=>[day,message(day)]))
  writeFileSync('ios/App/TodayWidget/Meals.json',JSON.stringify(data,null,2)+'\n')
} finally { await vite.close() }
