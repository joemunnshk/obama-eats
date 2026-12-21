import { useEffect, useState } from 'react'
import { SITE } from '../lib/site'

/**
 * On a phone this opens the phone's own share sheet. On a computer it copies
 * the line and the link, ready to paste.
 */
export function Share({ text, path, label = 'Share' }: { text: string; path: string; label?: string }) {
  const [said, setSaid] = useState('')

  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(''), 2500)
    return () => clearTimeout(t)
  }, [said])

  const share = async () => {
    if (__APP__) {
      // The app's own address means nothing to anybody else, so send the website's.
      const { Share: sheet } = await import('@capacitor/share')
      await sheet.share({ text, url: SITE + path }).catch(() => {})
      return
    }
    const url = new URL(path, window.location.origin).href
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      // Closing the sheet rejects the promise; that is not an error.
      await navigator.share({ text, url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      setSaid('Copied, ready to paste')
    } catch {
      setSaid('Copy the address from the bar above')
    }
  }

  return (
    <button type="button" className="btn btn-main" onClick={share}>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 10V2M5 4.5 8 1.8l3 2.7M4 7.5H3v6.5h10V7.5h-1" />
      </svg>
      <span aria-live="polite">{said || label}</span>
    </button>
  )
}
