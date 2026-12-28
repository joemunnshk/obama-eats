import { registerPlugin } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

const cloud = registerPlugin<{
  read(): Promise<Record<string,string>>
  write(input:{key:string;value:string}):Promise<void>
}>('ListCloud')
const keys = ['oe:saved','oe:been','oe:plans']
export const enabled = () => localStorage.getItem('oe:sync') === 'yes'
const stamp = (key:string) => 'oe:changed:'+key
export async function publish(key:string, value:string) {
  if (!keys.includes(key) || !enabled()) return
  const time = Date.now()
  localStorage.setItem(stamp(key),String(time))
  await cloud.write({key,value:JSON.stringify({time,value})})
}

// Each list is versioned independently. Initial opt-in merges both devices.
export async function sync(first=false) {
  if (!first && !enabled()) return
  const remote = await cloud.read()
  if (first) localStorage.setItem('oe:sync','yes')
  if (!enabled()) return
  for (const key of keys) {
    const local = localStorage.getItem(key) ?? '[]'
    const other = remote[key] && JSON.parse(remote[key])
    const time = Number(localStorage.getItem(stamp(key)) ?? 0)
    if (!other || (!first && time > other.time)) {
      await publish(key,local)
      continue
    }
    if (!first && time === other.time) continue
    const incoming = JSON.parse(other.value)
    if (!Array.isArray(incoming)) continue
    let value = other.value
    if (first) {
      const items = [...JSON.parse(local),...incoming]
      value = JSON.stringify(key === 'oe:plans' ? [...new Map(items.map(x=>[x.name,x])).values()] : [...new Set(items)])
      await publish(key,value)
    } else localStorage.setItem(stamp(key),String(other.time))
    localStorage.setItem(key,value)
    await Preferences.set({key,value})
    window.dispatchEvent(new StorageEvent('storage',{key,newValue:value}))
  }
}
