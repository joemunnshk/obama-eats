import { Contribution } from './Contribution'
import type { ReactNode } from 'react'
import { EMAIL } from '../lib/site'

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

const Contact = () => (
  <>
    Email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
  </>
)

export function PrivacyPage() {
  return (
    <Page title="Privacy">
      <p className="detail-lede">Last changed 29 December 2026. This covers the Obama Eats website and iPhone app.</p>
      <p>
        There are no accounts, no adverts and no tracking across other apps or sites. We do not sell or share information
        about you. Some features use other organisations' services, listed here.
      </p>

      <h2>What stays on your device</h2>
      <ul>
        <li>Your location. It is used on your device to sort places by distance or centre the map. Your coordinates stay on your device.</li>
        <li>Places you mark as eaten at, meals you save, named lists, private notes, visit photos, recently viewed meals, your answers in the daily game and, in the app, your daily notification setting.</li>
        <li>The app's daily notifications. They are written and scheduled on your iPhone.</li>
      </ul>
      <p>
        Deleting the app, or clearing this site's data in your browser, deletes the local copies. If you back up your iPhone, the
        backup can include the app's saved meals and settings.
      </p>

      <p>Optional iCloud sync copies saved meals, named lists and visited places to your Apple account. Notes, photos and browsing history are excluded. Turning sync off stops updates and leaves existing copies in place.</p>
      <h2>What is sent, and when</h2>
      <ul>
        <li>
          The map. Opening it loads map pictures from OpenStreetMap. It receives your IP address, the name of the app or
          browser, and which area of the map you are looking at.
        </li>
        <li>
          Place search. City centres from <Out href="https://www.geonames.org/">GeoNames</Out> (CC BY 4.0) are matched on this device. For other searches, your text and IP address go to OpenStreetMap's search service.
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
        <li>On the website we count birthday searches and clicks on restaurant pages, websites, maps and directions by day. These counters store no selected dates or visitor identifiers. The birthday results address itself contains the month and day.</li>
        <li>If you join the book waitlist, we store your email address and signup time in Cloudflare D1 for a single availability announcement. We delete the list after the announcement or if the project is cancelled. To leave or correct your address, <Contact /></li>
        <li>Links to sources and photos open other people's sites, which have their own policies.</li>
      </ul>
      <p>
        See the policies of <Out href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap</Out>,{' '}
        <Out href="https://www.cloudflare.com/privacypolicy/">Cloudflare</Out> and{' '}
        <Out href="https://policies.google.com/privacy">Google</Out>.
      </p>

      <h2>Your choices</h2>
      <p>
        Location and notifications are off until you allow them. Location is requested when you choose to use it,
        and you can say no. You can change either in your iPhone's Settings or your
        browser's settings, and everything else still works.
      </p>

      <h2>Questions</h2>
      <p>
        <Contact /> We use your email to respond to you and check suggested updates. We may publish verified facts and source links. Your email address stays private.
      </p>
    </Page>
  )
}

export function SupportPage() {
  return (
    <Page title="Support">
      <p>
        <Contact /> Questions and photo requests are welcome.
      </p>

      <Contribution expanded />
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
        Foundation, the White House or any restaurant listed. It is not a food delivery service and is not connected
        to one.
      </p>
    </Page>
  )
}
