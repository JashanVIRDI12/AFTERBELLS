import type { Order, Store } from '@/lib/db'
import { products, getVariant } from '@/lib/catalog'
import { site } from '@/lib/site'
import { getInventory } from '@/lib/inventory'
import { stockFrom } from '@/lib/stock'
import { inventoryAction } from '../actions'
import { Back, fmtDate } from './shared'
import styles from '../Admin.module.css'

/** One line per bottle: what is left, where the rest went, and an Edit that opens in place. */
export default async function Stock({ store, orders }: { store: Store; orders: Order[] }) {
  const [reserved, inventory, log] = await Promise.all([store.reservedByVariant(), getInventory(), store.listInventoryLog(30)])
  const stock = stockFrom(reserved, inventory)
  const by = (variantId: string, pick: (s: string) => boolean) =>
    orders.filter((o) => pick(o.status)).reduce((n, o) => n + (o.totals.lines.find((l) => l.variantId === variantId)?.qty ?? 0), 0)
  const name = (id: string) => {
    const found = getVariant(id)
    return found ? `${found.product.name} · ${found.variant.size}` : id
  }

  return (
    <>
      <p className={styles.hint}>
        Remaining = edition size − paid orders − sold offline − guests paying right now. Pause a bottle to stop online orders; you can still add orders by
        hand.
      </p>
      <ul className={styles.stockList}>
        {products.map((f) => {
          const id = f.variants[0].id
          const s = stock[id]
          const inv = inventory[id]
          const paid = by(id, (st) => st === 'paid')
          const shipped = by(id, (st) => st === 'dispatched' || st === 'delivered')
          const holds = Math.max(0, s.online - paid - shipped)
          const left = Math.max(0, s.edition - s.reserved)
          const share = s.edition ? left / s.edition : 0
          const state = inv.paused ? 'Paused' : left === 0 ? 'Sold out' : share <= site.edition.lowStockShare ? 'Low' : 'Open'
          return (
            <li key={id}>
              <div className={styles.stockRow}>
                <span className={styles.stockName}>
                  {f.name} <small>{f.variants[0].size}</small>
                </span>
                <span className={`${styles.badge} ${inv.paused || left === 0 ? styles.cancelled : state === 'Low' ? styles.pending : styles.delivered}`}>{state}</span>
                <span className={styles.stockLeft}>
                  <b>{left}</b> left of {s.edition}
                </span>
                <span className={styles.stockSplit}>
                  {paid} to ship · {shipped} shipped · {s.offline} offline{holds ? ` · ${holds} paying now` : ''}
                </span>
                <details className={styles.stockEdit}>
                  <summary>Edit</summary>
                  <form action={inventoryAction} className={styles.inlineForm}>
                    <Back q="tab=stock" />
                    <input type="hidden" name="variantId" value={id} />
                    <label>
                      Edition size
                      <input name="editionSize" type="number" min={0} defaultValue={inv.editionSize} required />
                    </label>
                    <label>
                      Sold offline
                      <input name="offline" type="number" min={0} defaultValue={inv.offline} required />
                    </label>
                    <label className={styles.grow}>
                      Why <small>(for the log)</small>
                      <input name="note" maxLength={200} placeholder="e.g. 12 sold at the launch event" />
                    </label>
                    <label className={styles.check}>
                      <input type="checkbox" name="paused" defaultChecked={inv.paused} />
                      Pause online
                    </label>
                    <button className={`btn btn--ink ${styles.small}`}>Save</button>
                  </form>
                </details>
              </div>
              <i className={styles.stockBar} aria-hidden>
                <i style={{ width: `${s.edition ? (left / s.edition) * 100 : 0}%` }} />
              </i>
            </li>
          )
        })}
      </ul>

      <details className={styles.fold}>
        <summary>Change log</summary>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <tbody>
              {log.map((l, i) => (
                <tr key={i}>
                  <td className={styles.nowrap}>{fmtDate(l.at)}</td>
                  <td>{name(l.variantId)}</td>
                  <td>{l.change}</td>
                  <td>
                    <small>{l.note ?? ''}</small>
                  </td>
                </tr>
              ))}
              {!log.length && (
                <tr>
                  <td colSpan={4}>No changes yet. The edition uses the sizes set in lib/site.ts.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
