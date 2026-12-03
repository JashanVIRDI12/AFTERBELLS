import type { Lead, Order, Store } from '@/lib/db'
import { customersFrom } from '@/lib/customers'
import Leads from './Leads'
import Customers from './Customers'
import Salon from './Salon'
import { Views, orderFor, toFollowUp } from './shared'

const VIEWS = ['open', 'contacted', 'ordered', 'waitlist', 'customers', 'salon'] as const
type View = (typeof VIEWS)[number]

/** Everyone the house knows: people to call back, the waitlist, customers and the Salon. */
export default async function People({ store, orders, leads, view }: { store: Store; orders: Order[]; leads: Lead[]; view: string }) {
  const current: View = (VIEWS as readonly string[]).includes(view) ? (view as View) : 'open'
  const subs = await store.listSubscribers()
  const contacts = leads.filter((l) => l.kind !== 'waitlist')
  const n: Record<View, number> = {
    open: toFollowUp(leads, orders).length,
    contacted: contacts.filter((l) => l.status !== 'open' && !orderFor(l, orders)).length,
    ordered: leads.filter((l) => orderFor(l, orders)).length,
    waitlist: leads.filter((l) => l.kind === 'waitlist').length,
    customers: customersFrom(orders, new Set()).length,
    salon: subs.length,
  }
  const label: Record<View, string> = {
    open: 'To follow up',
    contacted: 'Contacted',
    ordered: 'Became orders',
    waitlist: 'Waitlist',
    customers: 'Customers',
    salon: 'Salon',
  }

  return (
    <>
      <Views label="People" current={current} items={VIEWS.map((v) => ({ key: v, label: label[v], n: n[v], href: `/admin?tab=people&view=${v}` }))} />
      {current === 'customers' ? (
        <Customers orders={orders} subs={subs} />
      ) : current === 'salon' ? (
        <Salon subs={subs} />
      ) : (
        <Leads leads={leads} orders={orders} view={current} />
      )}
    </>
  )
}
