'use client'

import { useState } from 'react'
import type { Review } from '@/lib/db'
import styles from './Reviews.module.css'

function StarInput({ label, value, onChange, hint }: { label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <div className={styles.rateRow} role="radiogroup" aria-label={label}>
      <span className={styles.rateLabel}>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className={styles.starPick}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} of 5`}
            className={n <= value ? styles.starOn : ''}
            onClick={() => onChange(value === n && hint ? 0 : n)}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
              <path d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" stroke="currentColor" strokeWidth="1" />
            </svg>
          </button>
        ))}
      </span>
    </div>
  )
}

/** "Write a review" on a product page. A matching order (or the link in the review-request email) makes it a verified review. */
export default function ReviewForm({
  slug,
  name: product,
  token,
  onClose,
  onPublished,
}: {
  slug: string
  name: string
  token: string
  onClose: () => void
  onPublished: (r: Review) => void
}) {
  const [rating, setRating] = useState(0)
  const [longevity, setLongevity] = useState(0)
  const [comments, setComments] = useState('')
  const [name, setName] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'live' | 'waiting'>('idle')
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    if (!rating) return setError('Choose a star rating.')
    if (comments.trim().length < 12) return setError('Tell us a little more: a sentence or two.')
    if (name.trim().length < 2) return setError('Add your name.')
    setState('sending')
    const website = new FormData(e.currentTarget).get('website') ?? ''
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, rating, longevity, comments, name, orderNumber, email, token, website }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setState('idle')
        return setError(data.error ?? 'Something went wrong. Please try again.')
      }
      if (data.review) onPublished(data.review)
      setState(data.published ? 'live' : 'waiting')
    } catch {
      setState('idle')
      setError('Your review could not be sent. Please check your connection and try again.')
    }
  }

  if (state === 'live' || state === 'waiting') {
    return (
      <div className={styles.thanks} role="status">
        <p className={styles.thanksTitle}>Thank you</p>
        <p>
          {state === 'live'
            ? `Your review of ${product} is on the page, marked as a verified buyer.`
            : `Your review of ${product} has reached the house. It will appear here once it has been read.`}
        </p>
        <button type="button" className={styles.more} onClick={onClose}>
          Close
        </button>
      </div>
    )
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="hp" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <p className={styles.formTitle}>Your review of {product}</p>

      <StarInput label="Overall" value={rating} onChange={setRating} />
      <StarInput label="How long it lasts" hint="optional" value={longevity} onChange={setLongevity} />

      <div className="field">
        <label htmlFor="rv-text">Your review</label>
        <textarea
          id="rv-text"
          className="input"
          rows={4}
          maxLength={1500}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="How does it wear on you? Where do you wear it?"
        />
      </div>
      <div className="field">
        <label htmlFor="rv-name">Your name</label>
        <input id="rv-name" className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <small className={styles.fine}>Shown as first name and initial only.</small>
      </div>

      {token ? (
        <p className={styles.verifiedNote}>You are writing as a verified buyer.</p>
      ) : (
        <fieldset className={styles.verify}>
          <legend>
            Bought from us? <small>Add your order to show “Verified buyer” (optional)</small>
          </legend>
          <div className={styles.verifyRow}>
            <div className="field">
              <label htmlFor="rv-order">Order number</label>
              <input id="rv-order" className="input" placeholder="AB-1001" maxLength={20} value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rv-email">Email used to order</label>
              <input id="rv-email" className="input" type="email" autoComplete="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <small className={styles.fine}>Your email is never shown.</small>
        </fieldset>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.formActions}>
        <button className="btn btn--gold" disabled={state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Post review'}
        </button>
        <button type="button" className={styles.more} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}
