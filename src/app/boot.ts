import '@fontsource-variable/merriweather/opsz.css'
import '@fontsource-variable/merriweather/opsz-italic.css'
import '@fontsource-variable/public-sans/wght.css'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Preferences } from '@capacitor/preferences'
import { navigate } from '../lib/route'
import { topUp } from './daily'
import { askOnce } from './location'
import { restore } from './store'
import './app.css'

/** Everything the app does before it draws the first page. */
export async function boot() {
  document.documentElement.classList.add('app')
  // Never let a storage fault keep the app from opening.
  await restore().catch(() => {})

  const path = await Preferences.get({ key: 'startPath' }).catch(() => ({ value: null }))
  // Set only by the launch arguments that take the App Store screenshots.
  if (path.value?.startsWith('/')) window.history.replaceState(null, '', path.value)

  void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    const to: unknown = notification.extra?.path
    if (typeof to !== 'string' || !to.startsWith('/')) return
    navigate(to)
    window.scrollTo(0, 0)
  })
  // Once the first page is showing, so the question has the app behind it.
  window.setTimeout(() => void askOnce(), 800)
  void topUp()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void topUp()
  })
}
