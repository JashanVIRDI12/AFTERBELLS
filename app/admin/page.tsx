import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { checkAdmin } from '@/lib/admin-auth'
import { getStore, storageDurable } from '@/lib/db'
import { emailEnabled } from '@/lib/email'
import { razorpayEnabled } from '@/lib/razorpay'
import { isWaiting } from '@/lib/reviews'
import Today from './_sections/Today'
import Orders from './_sections/Orders'
import Reviews from './_sections/Reviews'
import People from './_sections/People'
import Stock from './_sections/Stock'
import Insights from './_sections/Insights'
import { toFollowUp } from './_sections/shared'
import styles from './Admin.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'House admin', robots: { index: false, follow: false } }

const TABS = [
  { key: 'today', label: 'Today' },
  { key: 'orders', label: 'Orders' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'people', label: 'People' },
  { key: 'stock', label: 'Stock' },
  { key: 'insights', label: 'Insights' },
] as const

/** Links from before the tabs were merged still land in the right place. */
const OLD: Record<string, string> = {
  overview: 'tab=today',
  inventory: 'tab=stock',
  feedback: 'tab=reviews',
  leads: 'tab=people',
  customers: 'tab=people&view=customers',
  salon: 'tab=people&view=salon',
}

export default async function AdminPage(props: PageProps<'/admin'>) {
  if (!checkAdmin((await headers()).get('authorization'))) notFound()
  const sp = await props.searchParams
  const str = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  if (OLD[str('tab')]) redirect(`/admin?${OLD[str('tab')]}${str('view') && str('tab') === 'leads' ? `&view=${str('view')}` : ''}`)
  const tab = TABS.find((t) => t.key === str('tab'))?.key ?? 'today'
  const ok = str('ok')
  const err = str('err')
  const store = await getStore()

  // what is waiting on the house, shown on the tabs
  const [orders, feedback, leads] = await Promise.all([store.listOrders(), store.listFeedback(), store.listLeads()])
  const badge: Partial<Record<(typeof TABS)[number]['key'], number>> = {
    orders: orders.filter((o) => o.status === 'paid').length,
    reviews: feedback.filter(isWaiting).length,
    people: toFollowUp(leads, orders).length,
  }

  const sys = [
    { label: store.kind === 'postgres' ? 'Database' : 'Local files', tone: store.kind === 'postgres' ? 'on' : storageDurable() ? 'warn' : 'off' },
    { label: razorpayEnabled() ? 'Razorpay' : 'Payments off', tone: razorpayEnabled() ? 'on' : 'off' },
    { label: emailEnabled() ? 'Email' : 'Email off', tone: emailEnabled() ? 'on' : 'warn' },
  ] as const

  return (
    <section className={styles.admin}>
      <div className={styles.top}>
        <header className={styles.bar}>
          <p className={styles.brand}>
            After Bells <span>Admin</span>
          </p>
          <ul className={styles.sys} aria-label="System">
            {sys.map((s) => (
              <li key={s.label} className={styles[s.tone]} title={s.tone === 'on' ? 'Working' : 'Needs attention'}>
                {s.label}
              </li>
            ))}
          </ul>
          <a href="/" target="_blank" rel="noreferrer" className={styles.siteLink}>
            View site ↗
          </a>
        </header>
        <nav className={styles.mainTabs} aria-label="Admin sections">
          {TABS.map((t) => (
            <a key={t.key} href={`/admin?tab=${t.key}`} className={t.key === tab ? styles.mainTabOn : ''} aria-current={t.key === tab ? 'page' : undefined}>
              {t.label}
              {badge[t.key] ? <span className={styles.count}>{badge[t.key]}</span> : null}
            </a>
          ))}
        </nav>
      </div>

      {!storageDurable() && <p className={styles.alert}>This host cannot keep files. Set DATABASE_URL before taking orders. Checkout is paused until then.</p>}
      {ok && (
        <p className={styles.flashOk} role="status">
          {ok}
        </p>
      )}
      {err && (
        <p className={styles.flashErr} role="alert">
          {err}
        </p>
      )}

      {tab === 'today' && <Today store={store} orders={orders} feedback={feedback} leads={leads} />}
      {tab === 'orders' && <Orders orders={orders} view={str('view')} q={str('q')} />}
      {tab === 'reviews' && <Reviews feedback={feedback} view={str('view')} />}
      {tab === 'people' && <People store={store} orders={orders} leads={leads} view={str('view')} />}
      {tab === 'stock' && <Stock store={store} orders={orders} />}
      {tab === 'insights' && <Insights store={store} days={Number(str('days')) || 30} />}
    </section>
  )
}
