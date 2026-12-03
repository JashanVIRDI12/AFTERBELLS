import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fragrances } from '@/lib/catalog'
import { getStore, storageDurable, storageUnavailable, type Order } from '@/lib/db'
import { findOrderForGuest, getOrder } from '@/lib/orders'
import { displayName, orderHolds } from '@/lib/reviews'
import { rateLimit, tooMany } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

const slugs = fragrances.map((f) => f.slug) as [string, ...string[]]

const Body = z.object({
  slug: z.enum(slugs),
  rating: z.number().int().min(1, 'Choose a star rating').max(5),
  longevity: z.number().int().min(0).max(5).optional().default(0),
  comments: z.string().trim().min(12, 'Tell us a little more: a sentence or two').max(1500),
  name: z.string().trim().min(2, 'Add your name').max(60),
  orderNumber: z.string().trim().max(20).optional().default(''),
  email: z.union([z.literal(''), z.email('Check the email address').max(120)]).optional().default(''),
  /** the order id from a review-request email: proof of purchase on its own */
  token: z.string().trim().max(64).optional().default(''),
  /** honeypot */
  website: z.string().max(200).optional(),
})

/**
 * A review written on a product page. A buyer whose order matches goes up at once as "Verified buyer";
 * anyone else waits for the house to read it in /admin → Reviews. The house can take any review down.
 */
export async function POST(req: Request) {
  if (!rateLimit(req, 'review', 5, 10 * 60_000)) return tooMany()
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Please check the form' }, { status: 422 })
  }
  const { website, token, slug, rating, longevity, comments, name, orderNumber, email } = parsed.data
  if (website) return NextResponse.json({ ok: true, published: false })
  if (!storageDurable()) return storageUnavailable('Reviews')

  let order: Order | undefined
  if (token) {
    const o = await getOrder(token)
    if (o && orderHolds(o, slug)) order = o
  } else if (orderNumber || email) {
    if (!orderNumber || !email) {
      return NextResponse.json({ error: 'Add both your order number and the email you ordered with, or leave both empty' }, { status: 422 })
    }
    const o = await findOrderForGuest(orderNumber, email)
    if (!o) return NextResponse.json({ error: 'We could not find an order with that number and email' }, { status: 422 })
    const f = fragrances.find((x) => x.slug === slug)!
    if (o.status === 'cancelled') return NextResponse.json({ error: 'That order was cancelled, so it cannot carry a verified review' }, { status: 422 })
    if (!orderHolds(o, slug)) return NextResponse.json({ error: `That order does not include ${f.name}` }, { status: 422 })
    order = o
  }

  const store = await getStore()
  if (order) {
    const orderId = order.id
    const already = (await store.listFeedback()).some((f) => f.orderId === orderId && f.fragrance.includes(slug))
    if (already) return NextResponse.json({ error: 'You have already reviewed this fragrance for that order. Thank you!' }, { status: 409 })
  }

  const verified = Boolean(order)
  await store.addFeedback({
    source: 'review',
    fragrance: [slug],
    scent: rating,
    longevity,
    packaging: 0,
    comments,
    name,
    orderNumber: order?.number ?? '',
    email: (order?.customer.email ?? email).toLowerCase(),
    consent: true,
    verified,
    ...(order ? { orderId: order.id, published: true } : {}),
  })
  if (verified) {
    revalidatePath('/fragrances/[slug]', 'page')
    revalidatePath('/')
  }
  // the writer sees their own review on the page at once
  const review = verified
    ? { id: `new-${Date.now()}`, fragrance: [slug], scent: rating, longevity, comments, name: displayName(name), verified, at: new Date().toISOString() }
    : undefined
  return NextResponse.json({ ok: true, published: verified, review })
}
