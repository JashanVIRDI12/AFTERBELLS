import type { Lead, Order } from '@/lib/db'
import { fragrances, getVariant } from '@/lib/catalog'
import { formatINR } from '@/lib/pricing'
import { site } from '@/lib/site'
import { leadStatusAction, removeLeadAction } from '../actions'
import ConfirmButton from './ConfirmButton'
import { Back, fmtDate, orderFor } from './shared'
import styles from '../Admin.module.css'

const KIND: Record<Lead['kind'], string> = {
  checkout: 'Left checkout',
  finder: 'Finder match',
  notify: 'Notify me',
  salon: 'Letters on WhatsApp',
  waitlist: 'Waitlist',
}
const HOUR: Record<string, string> = { 'amber-hour': 'Amber Hour', 'open-sky': 'Open Sky', 'iron-crown': 'Iron Crown', undecided: 'Not sure yet' }
const interestsOf = (l: Lead) => (l.interests ?? []).map((i) => HOUR[i] ?? i).join(', ')

const bag = (l: Lead) => (l.lines ?? []).map((x) => `${getVariant(x.variantId)?.product.name ?? x.variantId}${x.qty > 1 ? ` × ${x.qty}` : ''}`).join(', ')
const aboutName = (l: Lead) => (l.about ? (getVariant(l.about)?.product.name ?? fragrances.find((f) => f.slug === l.about)?.name ?? l.about) : '')

/** A first message the concierge can send as it is, or edit. */
function followUp(l: Lead) {
  const hi = `Hello${l.name ? ` ${l.name.split(' ')[0]}` : ''}, this is the After Bells concierge.`
  const f = fragrances.find((x) => x.slug === l.about) ?? (l.about ? fragrances.find((x) => getVariant(l.about!)?.product.slug.startsWith(x.slug)) : undefined)
  const url = f ? ` ${site.url}/fragrances/${f.slug}` : ''
  switch (l.kind) {
    case 'checkout':
      return `${hi} I saw you were choosing ${bag(l) || 'a fragrance'} on our website. May I help you complete your order? I can take it here on WhatsApp if that is easier.`
    case 'finder':
      return `${hi} Your hour is ${aboutName(l)}. ${f?.tagline ?? ''} It is ${formatINR(f?.variants[0].price ?? 0)} for 60 ml, with three 2 ml vials of the other hours and complimentary delivery. Shall I set one aside for you?${url}`
    case 'notify':
      return `${hi} You asked to hear about ${aboutName(l)}. It is available again. Shall I set one aside for you?${url}`
    case 'salon':
      return `${hi} Thank you for joining the house letters. We will write rarely: new hours and invitations only. Reply STOP at any time.`
    case 'waitlist':
      return `${hi} Thank you for joining the waitlist. The First Edition is opening, and you are among the first to know. ${site.url}`
  }
  return hi
}

const HINT: Record<string, string> = {
  open: 'Left a number or email without ordering: at checkout, in the finder, or asking about a sold-out hour. The WhatsApp link opens with a first message ready.',
  contacted: 'Already messaged. Reopen one to put it back on the list.',
  ordered: 'Leads who went on to order.',
  waitlist: 'Joined before the house opened.',
}

export default function Leads({ leads, orders, view }: { leads: Lead[]; orders: Order[]; view: 'open' | 'contacted' | 'ordered' | 'waitlist' }) {
  const rows = [...leads].reverse().map((l) => ({ l, order: orderFor(l, orders) }))
  const shown = rows.filter(({ l, order }) =>
    view === 'waitlist'
      ? l.kind === 'waitlist'
      : view === 'ordered'
        ? order
        : l.kind !== 'waitlist' && !order && (view === 'open' ? l.status === 'open' : l.status !== 'open'),
  )
  const back = `tab=people&view=${view}`

  return (
    <>
      <p className={styles.hint}>
        {HINT[view]}{' '}
        {view === 'waitlist' ? <a href="/api/admin/export?type=waitlist">Download (CSV)</a> : <a href="/api/admin/export?type=leads">Download all (CSV)</a>}
      </p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Who</th>
              <th>What</th>
              <th>When</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map(({ l, order }) => (
              <tr key={l.id}>
                <td className={styles.who}>
                  {l.name || '—'}
                  {l.phone && (
                    <small>
                      <a href={`https://wa.me/91${l.phone}?text=${encodeURIComponent(followUp(l))}`} target="_blank" rel="noopener noreferrer">
                        WhatsApp +91 {l.phone}
                      </a>
                    </small>
                  )}
                  {l.email && (
                    <small>
                      <a href={`mailto:${l.email}`}>{l.email}</a>
                    </small>
                  )}
                  {l.city || l.pin ? <small>{[l.city, l.pin].filter(Boolean).join(' · ')}</small> : null}
                </td>
                <td>
                  {KIND[l.kind]}
                  <small className={styles.items}>
                    {' · '}
                    {l.kind === 'checkout'
                      ? `${bag(l) || '—'}${l.total ? ` · ${formatINR(l.total)}` : ''}`
                      : (l.kind === 'waitlist' ? interestsOf(l) : aboutName(l)) || '—'}
                    {l.origin?.source ? ` · via ${l.origin.source}` : ''}
                  </small>
                  {order && (
                    <small className={styles.items}>
                      {' '}
                      · ordered <a href={`/admin?tab=orders&view=all&q=${encodeURIComponent(order.number)}`}>{order.number}</a>
                    </small>
                  )}
                </td>
                <td className={styles.nowrap}>{fmtDate(l.updatedAt)}</td>
                <td className={styles.rowActions}>
                  {!order && l.kind !== 'waitlist' && (
                    <form action={leadStatusAction}>
                      <Back q={back} />
                      <input type="hidden" name="leadId" value={l.id} />
                      <input type="hidden" name="status" value={l.status === 'open' ? 'contacted' : 'open'} />
                      <button className={l.status === 'open' ? `btn btn--ink ${styles.small}` : styles.textBtn}>{l.status === 'open' ? 'Done' : 'Reopen'}</button>
                    </form>
                  )}
                  <form action={removeLeadAction}>
                    <Back q={back} />
                    <input type="hidden" name="leadId" value={l.id} />
                    <ConfirmButton className={styles.textBtn} message="Delete this lead?">
                      Delete
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={4}>{view === 'open' ? 'Nobody to follow up. All clear.' : 'Nothing here yet.'}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
