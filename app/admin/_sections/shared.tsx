import type { Lead, Order, OrderStatus } from '@/lib/db'
import { RESERVING } from '@/lib/db'
import styles from '../Admin.module.css'

export const LABEL: Record<OrderStatus, string> = {
  pending: 'Awaiting payment',
  failed: 'Payment failed',
  paid: 'To dispatch',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const fmtDate = (s?: string) =>
  s ? new Date(s).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—'
export const fmtDay = (s?: string) =>
  s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—'

/** Hidden field that tells an action which admin view to return to. */
export function Back({ q }: { q: string }) {
  return <input type="hidden" name="back" value={q} />
}

export const PAY_METHODS = ['UPI', 'Cash', 'Bank transfer', 'Card (in person)', 'Other']

/** A paid order from the same person after the lead was taken. */
export function orderFor(l: Lead, orders: Order[]) {
  return orders.find(
    (o) =>
      RESERVING.includes(o.status) &&
      o.createdAt >= l.createdAt.slice(0, 10) &&
      ((l.email && o.customer.email.toLowerCase() === l.email) || (l.phone && o.customer.phone.replace(/\D/g, '').endsWith(l.phone))),
  )
}

/** Leads still worth a message: not the waitlist, not yet contacted, and no order since. */
export const toFollowUp = (leads: Lead[], orders: Order[]) => leads.filter((l) => l.kind !== 'waitlist' && l.status === 'open' && !orderFor(l, orders))

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <span>{label}</span>
      <b>
        {value}
        {sub ? <small> {sub}</small> : null}
      </b>
    </div>
  )
}

/** A row of sub-views (filters) with counts. */
export function Views({ items, current, label }: { items: { href: string; key: string; label: string; n?: number }[]; current: string; label: string }) {
  return (
    <nav className={styles.tabs} aria-label={label}>
      {items.map((v) => (
        <a key={v.key} href={v.href} className={v.key === current ? styles.tabOn : ''} aria-current={v.key === current ? 'page' : undefined}>
          {v.label}
          {v.n !== undefined && <small>{v.n}</small>}
        </a>
      ))}
    </nav>
  )
}
