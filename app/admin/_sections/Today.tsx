import type { Feedback, Lead, Order, Store } from '@/lib/db'
import { products } from '@/lib/catalog'
import { formatINR } from '@/lib/pricing'
import { site } from '@/lib/site'
import { getInventory } from '@/lib/inventory'
import { stockFrom } from '@/lib/stock'
import { average, isLive, isWaiting } from '@/lib/reviews'
import { LABEL, Stat, fmtDate, toFollowUp } from './shared'
import styles from '../Admin.module.css'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The first screen: what needs doing, then the few numbers that matter. */
export default async function Today({ store, orders, feedback, leads }: { store: Store; orders: Order[]; feedback: Feedback[]; leads: Lead[] }) {
  const since7 = new Date(Date.now() - 7 * 864e5)
  const [reserved, inventory, stats] = await Promise.all([store.reservedByVariant(), getInventory(), store.eventStats(since7)])
  const stock = stockFrom(reserved, inventory)

  const taken = orders.filter((o) => o.status === 'paid' || o.status === 'dispatched' || o.status === 'delivered')
  const collected = taken.reduce((s, o) => s + o.totals.dueNow, 0)
  const bottles = taken.reduce((s, o) => s + o.totals.count, 0)
  const week = taken.filter((o) => new Date(o.payment.paidAt ?? o.createdAt) >= since7)
  const toDispatch = orders.filter((o) => o.status === 'paid').length
  const unpaid = orders.filter(
    (o) => (o.status === 'pending' || o.status === 'failed') && Date.now() - new Date(o.createdAt).getTime() > 30 * 60_000 && new Date(o.createdAt) >= since7,
  ).length
  const waiting = feedback.filter(isWaiting).length
  const live = feedback.filter(isLive)
  const rating = average(live.map((f) => f.scent))
  const follow = toFollowUp(leads, orders).length

  const todo = [
    toDispatch && { href: '/admin?tab=orders&view=open', text: `${plural(toDispatch, 'order')} to dispatch` },
    waiting && { href: '/admin?tab=reviews', text: `${plural(waiting, 'review')} to approve` },
    follow && { href: '/admin?tab=people', text: `${plural(follow, 'lead')} to follow up` },
    unpaid && { href: '/admin?tab=orders&view=unpaid', text: `${plural(unpaid, 'checkout')} left unpaid this week` },
    ...products.flatMap((f) => {
      const s = stock[f.variants[0].id]
      const left = s.edition - s.reserved
      const href = '/admin?tab=stock'
      if (s.paused) return [{ href, text: `${f.name} ${f.variants[0].size} is paused` }]
      if (left <= 0) return [{ href, text: `${f.name} ${f.variants[0].size} is sold out` }]
      if (left / s.edition <= site.edition.lowStockShare) return [{ href, text: `${f.name} ${f.variants[0].size}: only ${left} left` }]
      return []
    }),
  ].filter(Boolean) as { href: string; text: string }[]

  return (
    <>
      <h2 className={`${styles.h2} ${styles.first}`}>Needs you</h2>
      {todo.length ? (
        <ul className={styles.todo}>
          {todo.map((t) => (
            <li key={t.text}>
              <a href={t.href}>
                {t.text} <span aria-hidden>→</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.clear}>Nothing waiting. All clear.</p>
      )}

      <div className={styles.kpis}>
        <Stat label="Collected" value={formatINR(collected)} sub={week.length ? `· ${formatINR(week.reduce((s, o) => s + o.totals.dueNow, 0))} this week` : undefined} />
        <Stat label="Orders" value={taken.length} sub={`· ${bottles} bottles`} />
        <Stat label="Visitors, 7 days" value={stats.visitors} />
        <Stat label="Rating" value={rating ? `${rating.toFixed(1)} ★` : '—'} sub={live.length ? `· ${live.length} live` : undefined} />
      </div>

      <div className={styles.split}>
        <div>
          <h2 className={styles.h2}>Latest orders</h2>
          <ul className={styles.rows}>
            {[...orders]
              .reverse()
              .slice(0, 6)
              .map((o) => (
                <li key={o.id}>
                  <a href={`/admin?tab=orders&view=all&q=${encodeURIComponent(o.number)}`}>
                    <b>{o.number}</b>
                    <span>
                      {o.customer.name}
                      <small>{fmtDate(o.createdAt)}</small>
                    </span>
                    <span className={`${styles.badge} ${styles[o.status]}`}>{LABEL[o.status]}</span>
                    <span className={styles.amt}>{formatINR(o.totals.dueNow)}</span>
                  </a>
                </li>
              ))}
            {!orders.length && <li className={styles.none}>No orders yet.</li>}
          </ul>
          <a href="/admin?tab=orders&view=all" className={styles.link}>
            All orders →
          </a>
        </div>

        <div>
          <h2 className={styles.h2}>Stock left</h2>
          <ul className={styles.meter}>
            {products.map((f) => {
              const s = stock[f.variants[0].id]
              const left = Math.max(0, s.edition - s.reserved)
              return (
                <li key={f.slug}>
                  <span>
                    {f.name} <small>{f.variants[0].size}</small>
                  </span>
                  <b>
                    {left}
                    <small>/{s.edition}</small>
                  </b>
                  <i aria-hidden>
                    <i style={{ width: `${s.edition ? (left / s.edition) * 100 : 0}%` }} />
                  </i>
                </li>
              )
            })}
          </ul>
          <a href="/admin?tab=stock" className={styles.link}>
            Manage stock →
          </a>
        </div>
      </div>

      <p className={styles.exports}>
        Download (Excel CSV): <a href="/api/admin/export?type=orders">Orders</a> · <a href="/api/admin/export?type=customers">Customers</a> ·{' '}
        <a href="/api/admin/export?type=subscribers">Salon</a> · <a href="/api/admin/export?type=waitlist">Waitlist</a> ·{' '}
        <a href="/api/admin/export?type=feedback">Reviews</a>
      </p>
    </>
  )
}
