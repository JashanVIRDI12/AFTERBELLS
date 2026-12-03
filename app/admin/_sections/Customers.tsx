import type { Order, Subscriber } from '@/lib/db'
import { formatINR } from '@/lib/pricing'
import { customersFrom } from '@/lib/customers'
import { Stat, fmtDay } from './shared'
import styles from '../Admin.module.css'

export default function Customers({ orders, subs }: { orders: Order[]; subs: Subscriber[] }) {
  const customers = customersFrom(orders, new Set(subs.map((s) => s.email)))
  const orderCount = customers.reduce((s, c) => s + c.orders, 0)

  return (
    <>
      <div className={styles.kpis}>
        <Stat label="Customers" value={customers.length} />
        <Stat label="Came back" value={customers.filter((c) => c.orders > 1).length} />
        <Stat label="Average order" value={orderCount ? formatINR(customers.reduce((s, c) => s + c.spent, 0) / orderCount) : '—'} />
      </div>
      <p className={styles.hint}>
        Everyone who has paid for an order. Click a name to see their orders. <a href="/api/admin/export?type=customers">Download (CSV)</a>
      </p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>City</th>
              <th>Orders</th>
              <th>Spent</th>
              <th>Favourite</th>
              <th>Since</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.email}>
                <td className={styles.who}>
                  <a href={`/admin?tab=orders&view=all&q=${encodeURIComponent(c.email)}`}>{c.name}</a>
                  {c.salon && <small>Salon member</small>}
                </td>
                <td className={styles.who}>
                  <a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noreferrer">
                    +91 {c.phone}
                  </a>
                  <small>
                    <a href={`mailto:${c.email}`}>{c.email}</a>
                  </small>
                </td>
                <td>
                  {c.city}
                  <small className={styles.items}> · {c.state}</small>
                </td>
                <td>
                  {c.orders}
                  <small className={styles.items}> · {c.bottles} btl</small>
                </td>
                <td>{formatINR(c.spent)}</td>
                <td>{c.favourite}</td>
                <td className={styles.nowrap}>{fmtDay(c.first)}</td>
              </tr>
            ))}
            {!customers.length && (
              <tr>
                <td colSpan={7}>No customers yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
