import type { ReactNode } from 'react'
import { CONTACT } from '../lib/site'

/** Privacy and support, the same words on the website and in the app. */
function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="meal-page info-page">
      <h1 className="meal-title">{title}</h1>
      {children}
    </article>
  )
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

function Contact() {
  return (
    <>
      {CONTACT.email && (
        <>
          Email <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>, or{' '}
        </>
      )}
      {CONTACT.email ? 'open' : 'Open'} an issue on <Out href={CONTACT.issues}>the project's GitHub page</Out>. GitHub issues are public,
      so leave out anything private.
    </>
  )
}

export function PrivacyPage() {
  return (
    <Page title="Privacy">
      <p className="detail-lede">Last changed 21 December 2026. This covers the Obama Eats website and iPhone app.</p>
      <p>
        There are no accounts, no adverts and no tracking across other apps or sites. We do not sell or share information
        about you. Some features use other organisations' services, listed here.
      </p>

      <h2>What stays on your device</h2>
      <ul>
        <li>Your location. It is used on your device to sort places by distance, and is not sent to us or anyone else.</li>
        <li>Places you mark as eaten at and, in the app, meals you save and your daily notification setting.</li>
        <li>The app's daily notifications. They are written and scheduled on your iPhone.</li>
      </ul>
      <p>
        Deleting the app, or clearing this site's data in your browser, deletes these. If you back up your iPhone, the
        backup can include the app's saved meals and settings.
      </p>

      <h2>What is sent, and when</h2>
      <ul>
        <li>
          The map. Opening it loads map pictures from OpenStreetMap. It receives your IP address, the name of the app or
          browser, and which area of the map you are looking at.
        </li>
        <li>
          Place search. If you type a place to search near, that text and your IP address go to OpenStreetMap's search
          service. In the app, a city already in our records is found on your phone and nothing is sent.
        </li>
        <li>
          The app's settings file. When you open the map or search for a place, the app reads a small file from
          obamaeats.com that says which map service to use. Nothing about you is added to the request.
        </li>
        <li>
          The website. Cloudflare delivers it and receives your IP address and browser details to do so. We also use
          Cloudflare Web Analytics to count visits. It uses no cookies. The website's fonts load from Google, which
          receives your IP address. The app has its fonts built in and has no analytics.
        </li>
        <li>Links to sources and photos open other people's sites, which have their own policies.</li>
      </ul>
      <p>
        See the policies of <Out href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap</Out>,{' '}
        <Out href="https://www.cloudflare.com/privacypolicy/">Cloudflare</Out> and{' '}
        <Out href="https://policies.google.com/privacy">Google</Out>.
      </p>

      <h2>Your choices</h2>
      <p>
        Location and notifications are off until you allow them. You can change either in your iPhone's Settings or your
        browser's settings, and everything else still works.
      </p>

      <h2>Questions</h2>
      <p>
        <Contact /> If you write to us, we use your message only to answer it.
      </p>
    </Page>
  )
}

export function SupportPage() {
  return (
    <Page title="Support">
      <p>
        <Contact /> Corrections, missing meals and photo requests are welcome. For a correction, a link to a published
        source helps most.
      </p>

      <h2>Common questions</h2>
      <dl className="qa">
        <dt>The map is blank</dt>
        <dd>The street map needs an internet connection. In the app, meals, search and photos work without one.</dd>
        <dt>Near me cannot find me</dt>
        <dd>
          On an iPhone, open Settings, then Obama Eats, then Location, and choose While Using the App. You can also type a
          town or city instead.
        </dd>
        <dt>The app's daily meal stopped arriving</dt>
        <dd>The iPhone holds about two months of them at a time. Opening the app sets the next two months.</dd>
        <dt>A photo is mine</dt>
        <dd>Tell us which one and it will be changed or taken down.</dd>
      </dl>

      <h2>About</h2>
      <p>
        Obama Eats is an unofficial, independent record. It is not affiliated with or endorsed by Barack Obama, the Obama
        Foundation, the White House or any restaurant listed.
      </p>
    </Page>
  )
}
