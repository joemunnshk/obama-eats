import { useState } from 'react'
import { post } from '../lib/events'
import { EMAIL } from '../lib/site'

export function Book() {
  const [state, setState] = useState<'ready' | 'sending' | 'joined' | 'error'>('ready')
  return (
    <article className="meal-page info-page">
      <p className="detail-kicker">From the archive</p>
      <h1 className="meal-title">Obama Eats, the coffee table book</h1>
      <p className="detail-lede">From the inaugural luncheon to a bowl of bún chả in Hanoi, we’re planning a book of photographs and stories about eight years of presidential meals.</p>
      <h2>Join the waitlist</h2>
      <p>By joining, you agree to receive one email if the book becomes available to order. Joining is free and doesn’t reserve a copy.</p>
      {state === 'joined' ? <p role="status">You’re on the list. Thanks for your interest!</p> : (
        <form method="post" action="/api/book" className="book-form" onSubmit={async e => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setState('sending')
          try {
            const result = await post('book', { email: String(form.get('email')), company: String(form.get('company')) })
            setState(result.status === 204 ? 'joined' : 'error')
          } catch {
            setState('error')
          }
        }}>
          <input hidden name="company" autoComplete="off" />
          <label>Email address<input required name="email" type="email" autoComplete="email" maxLength={254} /></label>
          <button className="btn btn-main" disabled={state === 'sending'}>{state === 'sending' ? 'Joining…' : 'Join the waitlist'}</button>
          {state === 'error' && <p role="alert">We couldn’t add you. Check your email address and try again, or <a href={`mailto:${EMAIL}?subject=Book%20waitlist`}>email us</a>.</p>}
        </form>
      )}
      <p>We’ll use your email only for the book announcement. <a href={`mailto:${EMAIL}?subject=Leave%20book%20waitlist`}>Leave the list</a> at any time. <a href="/privacy/">Privacy</a></p>
      <p>Obama Eats is an independent project with no affiliation with Barack Obama or the Obama Foundation.</p>
    </article>
  )
}
