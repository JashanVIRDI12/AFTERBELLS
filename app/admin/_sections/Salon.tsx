import type { Subscriber } from '@/lib/db'
import { addSubscriberAction, removeSubscriberAction } from '../actions'
import ConfirmButton from './ConfirmButton'
import { Back, fmtDay } from './shared'
import styles from '../Admin.module.css'

const back = 'tab=people&view=salon'

export default function Salon({ subs: all }: { subs: Subscriber[] }) {
  const subs = [...all].reverse()
  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.hint}>
          The house letters list. <a href="/api/admin/export?type=subscribers">Download (CSV)</a>
        </p>
        <form action={addSubscriberAction} className={styles.search}>
          <Back q={back} />
          <input name="email" type="email" required placeholder="Add an email address" aria-label="Email to add" />
          <button className={`btn btn--line ${styles.small}`}>Add</button>
        </form>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Email</th>
              <th>Joined</th>
              <th>From</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.email}>
                <td>
                  <a href={`mailto:${s.email}`}>{s.email}</a>
                </td>
                <td className={styles.nowrap}>{fmtDay(s.at)}</td>
                <td>{s.source ?? 'website'}</td>
                <td className={styles.rowActions}>
                  <form action={removeSubscriberAction}>
                    <Back q={back} />
                    <input type="hidden" name="email" value={s.email} />
                    <ConfirmButton className={styles.textBtn} message={`Remove ${s.email} from the Salon?`}>
                      Remove
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
            {!subs.length && (
              <tr>
                <td colSpan={4}>No members yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
