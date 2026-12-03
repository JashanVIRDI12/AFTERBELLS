'use client'

import { useEffect, useState } from 'react'
import type { Review } from '@/lib/db'
import { fragrances } from '@/lib/catalog'
import ReviewForm from './ReviewForm'
import styles from './Reviews.module.css'

const monthYear = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
const nameOf = (slug: string) => fragrances.find((f) => f.slug === slug)?.name ?? ''
const SHOWN = 6

function avg(ns: number[]) {
  const given = ns.filter((n) => n > 0)
  return given.length ? given.reduce((a, b) => a + b, 0) / given.length : 0
}

export function Stars({ value, className }: { value: number; className?: string }) {
  const full = Math.round(value)
  return (
    <span className={`${styles.stars} ${className ?? ''}`} aria-hidden>
      {'★★★★★'.slice(0, full)}
      <span>{'★★★★★'.slice(full)}</span>
    </span>
  )
}

/**
 * Clients' own words. On a product page (`product` given) it is the full review section: the average, the spread,
 * the reviews and a "Write a review" form, shown even before the first review. Elsewhere it renders nothing until
 * there is something to quote. Reviews come from /admin → Reviews: verified buyers go up at once, others once approved.
 */
export default function Reviews({
  reviews: initial,
  title = 'In their words',
  showFragrance = false,
  product,
}: {
  reviews: Review[]
  title?: string
  showFragrance?: boolean
  product?: { slug: string; name: string }
}) {
  const [reviews, setReviews] = useState(initial)
  const [writing, setWriting] = useState(false)
  const [token, setToken] = useState('')
  const [all, setAll] = useState(false)

  // a review-request email links here with ?review=<order id>: open the form as a verified buyer
  useEffect(() => {
    if (!product) return
    const t = new URLSearchParams(window.location.search).get('review')
    if (t && /^[\w-]{8,64}$/.test(t)) {
      setToken(t)
      setWriting(true)
      document.getElementById('reviews')?.scrollIntoView({ block: 'start' })
    }
  }, [product])

  if (!product && !reviews.length) return null

  const count = reviews.length
  const rating = avg(reviews.map((r) => r.scent))
  const lasting = avg(reviews.map((r) => r.longevity))
  const spread = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.scent === n).length }))
  const shown = all ? reviews : reviews.slice(0, SHOWN)

  return (
    <section id="reviews" className={`${styles.section} ${product && !count ? styles.quiet : ''}`} data-header="light" aria-labelledby="reviews-title">
      <div className="wrap">
        <header className={`${styles.head} ${product && count > 0 ? styles.headFull : ''}`}>
          <div>
            <p className="t-eyebrow">From our clients</p>
            <h2 id="reviews-title" className={`t-title ${styles.title}`}>
              {product && !count ? 'Worn it? Tell us' : title}
            </h2>
          </div>

          {product && count > 0 && (
            <div className={styles.summary}>
              <p className={styles.score}>
                <b>
                  {rating.toFixed(1)}
                  <span className="sr-only"> out of 5</span>
                </b>
                <span>
                  <Stars value={rating} />
                  <small>
                    {count} review{count === 1 ? '' : 's'}
                    {lasting ? ` · lasts ${lasting.toFixed(1)}/5` : ''}
                  </small>
                </span>
              </p>
              <ul className={styles.spread} aria-label="Ratings">
                {spread.map(({ n, c }) => (
                  <li key={n}>
                    <span>{n}★</span>
                    <i>
                      <i style={{ width: `${count ? (c / count) * 100 : 0}%` }} />
                    </i>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product && (
            <div className={styles.writeRow}>
              {!count && !writing && <p className={styles.first}>Be the first to write about {product.name}.</p>}
              {!writing && (
                <button type="button" className="btn btn--line" onClick={() => setWriting(true)}>
                  Write a review
                </button>
              )}
            </div>
          )}
        </header>

        {product && writing && (
          <ReviewForm
            slug={product.slug}
            name={product.name}
            token={token}
            onClose={() => setWriting(false)}
            onPublished={(r) => setReviews((list) => [r, ...list])}
          />
        )}

        {count > 0 && (
          <ul className={styles.list}>
            {shown.map((r) => (
              <li key={r.id} className={styles.card}>
                <p className={styles.rate}>
                  <Stars value={r.scent} />
                  <span className="sr-only">Rated {r.scent} out of 5</span>
                </p>
                <blockquote className={styles.quote}>
                  <p>{r.comments}</p>
                </blockquote>
                <p className={styles.by}>
                  <span className={styles.who}>
                    {r.name}
                    {r.verified && <span className={styles.verified}>Verified buyer</span>}
                  </span>
                  <span>
                    {showFragrance && r.fragrance.length ? `${r.fragrance.map(nameOf).filter(Boolean).join(', ')} · ` : ''}
                    {monthYear(r.at)}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}

        {count > SHOWN && (
          <button type="button" className={styles.more} onClick={() => setAll((v) => !v)}>
            {all ? 'Show fewer' : `Show all ${count} reviews`}
          </button>
        )}
      </div>
    </section>
  )
}
