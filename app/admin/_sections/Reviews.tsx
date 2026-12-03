import type { Feedback } from '@/lib/db'
import { fragrances } from '@/lib/catalog'
import { average, displayName, isLive, isWaiting } from '@/lib/reviews'
import { publishFeedbackAction, removeFeedbackAction } from '../actions'
import ConfirmButton from './ConfirmButton'
import { Back, Stat, Views, fmtDate } from './shared'
import styles from '../Admin.module.css'

const VIEWS = [
  { key: 'waiting', label: 'To approve', match: isWaiting },
  { key: 'live', label: 'On the site', match: isLive },
  { key: 'all', label: 'All', match: () => true },
] as const

const nameOf = (slug: string) => fragrances.find((f) => f.slug === slug)?.name ?? slug
const stars = (n: number) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(n)

/**
 * Every client's words in one list: reviews written on the product pages and the feedback card in the parcel.
 * Verified buyers' reviews go up by themselves; the rest wait here. Anything can be taken down or deleted.
 */
export default function Reviews({ feedback, view }: { feedback: Feedback[]; view: string }) {
  const list = [...feedback].reverse()
  const counts = Object.fromEntries(VIEWS.map((v) => [v.key, list.filter(v.match).length])) as Record<(typeof VIEWS)[number]['key'], number>
  const current = VIEWS.find((v) => v.key === view) ?? (counts.waiting ? VIEWS[0] : counts.live ? VIEWS[1] : VIEWS[2])
  const shown = list.filter(current.match)
  const live = list.filter(isLive)
  const back = `tab=reviews&view=${current.key}`

  return (
    <>
      <div className={styles.kpis}>
        <Stat label="Rating on the site" value={average(live.map((f) => f.scent))?.toFixed(1) ?? '—'} sub={`· ${live.length} live`} />
        <Stat label="Lasts (all)" value={average(list.map((f) => f.longevity))?.toFixed(1) ?? '—'} />
        <Stat label="Packaging (cards)" value={average(list.map((f) => f.packaging))?.toFixed(1) ?? '—'} />
        <Stat label="Verified buyers" value={list.filter((f) => f.verified).length} />
      </div>

      <Views
        label="Filter reviews"
        current={current.key}
        items={VIEWS.map((v) => ({ key: v.key, label: v.label, n: counts[v.key], href: `/admin?tab=reviews&view=${v.key}` }))}
      />
      <p className={styles.hint}>
        Verified buyers (their order matched) go on the site at once. Others wait here for you. Private feedback (not agreed to share) never goes up.
      </p>

      <ul className={styles.reviews}>
        {shown.map((f) => {
          const state = isLive(f) ? 'live' : isWaiting(f) ? 'waiting' : !f.consent || !f.comments.trim() ? 'private' : 'hidden'
          return (
            <li key={f.id} className={styles[`r_${state}`]}>
              <div className={styles.rHead}>
                <span className={styles.rStars} aria-label={`${f.scent} out of 5`}>
                  {stars(f.scent)}
                </span>
                <b>{f.fragrance.map(nameOf).join(', ')}</b>
                <span className={styles.rTag}>
                  {state === 'live' ? 'On the site' : state === 'waiting' ? 'To approve' : state === 'hidden' ? 'Taken down' : 'Private'}
                </span>
                {f.verified && <span className={styles.rVerified}>Verified buyer</span>}
              </div>
              {f.comments.trim() ? <p className={styles.rText}>{f.comments}</p> : <p className={styles.rEmpty}>No comment written.</p>}
              <p className={styles.rMeta}>
                {f.name ? `${f.name}${f.consent ? ` (shown as ${displayName(f.name)})` : ''}` : 'Anonymous'}
                {f.orderNumber && (
                  <>
                    {' · '}
                    <a href={`/admin?tab=orders&view=all&q=${encodeURIComponent(f.orderNumber)}`}>{f.orderNumber}</a>
                  </>
                )}
                {f.email && ` · ${f.email}`} · {f.source === 'review' ? 'product page' : 'feedback card'} · {fmtDate(f.at)}
                {f.longevity > 0 && ` · lasts ${f.longevity}/5`}
                {f.packaging > 0 && ` · packaging ${f.packaging}/5`}
              </p>
              <div className={styles.rActions}>
                {f.consent && f.comments.trim() && (
                  <form action={publishFeedbackAction}>
                    <Back q={back} />
                    <input type="hidden" name="feedbackId" value={f.id} />
                    <input type="hidden" name="on" value={f.published ? '0' : '1'} />
                    <button className={f.published ? styles.textBtn : `btn btn--ink ${styles.small}`}>{f.published ? 'Take down' : state === 'hidden' ? 'Put back up' : 'Approve'}</button>
                  </form>
                )}
                <form action={removeFeedbackAction}>
                  <Back q={back} />
                  <input type="hidden" name="feedbackId" value={f.id} />
                  <ConfirmButton className={styles.textBtn} message="Delete this review for good? It cannot be brought back.">
                    Delete
                  </ConfirmButton>
                </form>
              </div>
            </li>
          )
        })}
        {!shown.length && <li className={styles.none}>{current.key === 'waiting' ? 'Nothing to approve.' : 'No reviews yet.'}</li>}
      </ul>
    </>
  )
}
