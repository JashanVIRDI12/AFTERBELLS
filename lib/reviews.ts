import 'server-only'
import { getFragrance } from './catalog'
import { getStore, RESERVING, type Feedback, type Order, type Review } from './db'

/** "Priya Sharma" → "Priya S." — enough to be a real person, not enough to find them. */
export const displayName = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'A client'
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts.at(-1)![0].toUpperCase()}.`
}

/** On the site: the writer agreed to be quoted, there is something to quote, and the house has not taken it down. */
export const isLive = (f: Feedback) => f.published === true && f.consent && Boolean(f.comments.trim())
/** Waiting for the house to read it before it can go up. */
export const isWaiting = (f: Feedback) => f.published === undefined && f.consent && Boolean(f.comments.trim())

/**
 * Reviews on the site, newest first: verified buyers' reviews, and the rest once the house approves them.
 * Never fails a page: if the store cannot be reached, there are simply no reviews to show.
 */
export async function getReviews(slug?: string, limit = 6): Promise<Review[]> {
  try {
    const all = await (await getStore()).listFeedback()
    return all
      .filter((f) => isLive(f) && (!slug || f.fragrance.includes(slug)))
      .reverse()
      .slice(0, limit)
      .map((f) => ({
        id: f.id ?? f.at,
        fragrance: f.fragrance,
        scent: f.scent,
        longevity: f.longevity,
        comments: f.comments.trim(),
        name: displayName(f.name),
        verified: Boolean(f.verified),
        at: f.at,
      }))
  } catch (e) {
    console.error('reviews unavailable', e)
    return []
  }
}

/** The mean of the ratings that were given (0 = not asked), to one decimal; null when there are none. */
export function average(ratings: number[]) {
  const given = ratings.filter((n) => n > 0)
  return given.length ? Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10 : null
}

/** Average rating and count, for structured data: only once there are enough to mean something. */
export function ratingSummary(reviews: Review[]) {
  if (reviews.length < 3) return null
  return { ratingValue: average(reviews.map((r) => r.scent)) ?? 0, reviewCount: reviews.length }
}

/** Does this paid order hold the fragrance (the 60 ml, its 15 ml, or the gift set of all three)? */
export function orderHolds(o: Order, slug: string) {
  if (!RESERVING.includes(o.status)) return false
  return o.totals.lines.some((l) => l.slug === slug || l.variantId === '15ml-gift-set' || getFragrance(l.slug)?.parentSlug === slug)
}
