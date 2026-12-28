import { BrowseLink } from './BrowseLink'
import { REPORTED, photoBadge, photoSrc, placeLine, shortDate, type MealEntry } from '../lib/data'
import { COMPANY, COUNTRY_COUNT, FACT_BY_KEY, FACTS, REGULARS, STATE_COUNT, TOP_STATES, WITH_MICHELLE, type Fact } from '../lib/stats'
import { isPlainClick, mealPath, navigate, statPath } from '../lib/route'
import { BirthdayPicker } from './BirthdayPicker'
import { Share } from './Share'

/**
 * The record in numbers. Every number opens to the meals behind it, so a
 * reader can check it. A shared fact has its own address, which puts that
 * fact at the top and gives it its own preview.
 */
export function StatsPage({ first }: { first?: string }) {
  const lead = first ? FACT_BY_KEY.get(first) : undefined
  const facts = lead ? [lead, ...FACTS.filter((f) => f !== lead)] : FACTS

  return (
    <article className="meal-page stats">
      <header className="stats-head">
        <h1 className="meal-title">Obama’s presidency, by what he ate</h1>
        <p className="detail-lede">
          These count the {REPORTED.length} meals somebody reported, so each number is the least it could be. Open any of them to see
          the meals.
        </p>
      </header>

      {facts.map((f) => (
        <FactRow key={f.key} fact={f} />
      ))}

      <div className="ranks">
        <Rank
          title="Where he kept going back"
          intro="Restaurants, bars and stands with four visits or more."
          rows={REGULARS}
        />
        <Rank
          title="Who he ate with"
          intro={`Michelle Obama was at ${WITH_MICHELLE} of the meals. Outside the family, these are the names that come up most, official dinners included. Most of Joe Biden\u2019s are their regular lunches.`}
          rows={COMPANY}
        />
        <section className="rank">
          <h2>Where he ate most</h2>
          <p>
            The record covers {STATE_COUNT} states and {COUNTRY_COUNT} countries and territories. These are the top ten places in the US.
          </p>
          <ol>
            {TOP_STATES.map((s) => (
              <li key={s.name}>
                <BrowseLink className="rank-row" filters={{ country: 'United States', state: s.name }}>
                  <span className="rank-name">{s.name}</span>
                  <span className="rank-n">{s.n}</span>
                </BrowseLink>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <BirthdayPicker title="What did Obama eat on your birthday?" />
    </article>
  )
}

function FactRow({ fact: f }: { fact: Fact }) {
  const img = f.photo?.image
  return (
    <section className={img ? 'fact has-photo' : 'fact'}>
      <div className="fact-main">
        <h2>
          <span className="fact-n">{f.n}</span> {f.head}
        </h2>
        <p className="fact-body">{f.body}</p>
        {f.source && (
          <p className="fact-source">
            Source:{' '}
            <a href={f.source.url} target="_blank" rel="noreferrer">
              {f.source.title}
            </a>
          </p>
        )}
        {f.meals.length > 0 && <MealsBehind meals={f.meals} label={f.meals.length === 1 ? 'See the meal' : `See all ${f.meals.length}`} />}
        <div className="actions">
          <Share label="Share this" text={f.share} path={statPath(f.key)} />
        </div>
      </div>
      {img && f.photo && (
        <figure className="fact-photo">
          <MealAnchor meal={f.photo}>
            <img src={photoSrc(img)} alt={`${f.photo.venue}, ${placeLine(f.photo)}`} loading="lazy" decoding="async" />
          </MealAnchor>
          <figcaption>
            {f.photo.venue}, {shortDate(f.photo.date)}. {photoBadge(img) ? `${photoBadge(img)}. ` : ''}
            {img.credit}
          </figcaption>
        </figure>
      )}
    </section>
  )
}

function Rank({ title, intro, rows }: { title: string; intro: string; rows: { name: string; sub: string; meals: MealEntry[] }[] }) {
  return (
    <section className="rank">
      <h2>{title}</h2>
      <p>{intro}</p>
      <ol>
        {rows.map((r) => (
          <li key={r.name}>
            <details>
              <summary className="rank-row">
                <span className="rank-name">
                  {r.name} <span className="rank-sub">{r.sub}</span>
                </span>
                <span className="rank-n">{r.meals.length}</span>
              </summary>
              <MealLines meals={r.meals} />
            </details>
          </li>
        ))}
      </ol>
    </section>
  )
}

function MealsBehind({ meals, label }: { meals: MealEntry[]; label: string }) {
  return (
    <details className="behind">
      <summary>{label}</summary>
      <MealLines meals={meals} />
    </details>
  )
}

function MealLines({ meals }: { meals: MealEntry[] }) {
  return (
    <ul className="lines">
      {meals.map((m) => (
        <li key={m.id}>
          <MealAnchor meal={m}>{m.venue}</MealAnchor>
          <span>{shortDate(m.date)}</span>
        </li>
      ))}
    </ul>
  )
}

function MealAnchor({ meal: m, children }: { meal: MealEntry; children: React.ReactNode }) {
  return (
    <a
      href={mealPath(m.id)}
      onClick={(ev) => {
        if (!isPlainClick(ev)) return
        ev.preventDefault()
        navigate(mealPath(m.id))
        window.scrollTo(0, 0)
      }}
    >
      {children}
    </a>
  )
}
