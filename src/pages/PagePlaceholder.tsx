import type { ReactNode } from 'react'
import styles from './PagePlaceholder.module.css'

interface PagePlaceholderProps {
  description: string
  heading: string
  plannedAreas: readonly string[]
  supportingContent?: ReactNode
}

export function PagePlaceholder({
  description,
  heading,
  plannedAreas,
  supportingContent,
}: PagePlaceholderProps) {
  return (
    <section aria-labelledby="page-heading" className={styles.page}>
      <div className={styles.headingGroup}>
        <p className={styles.eyebrow}>Session 02 · Application shell</p>
        <h1 id="page-heading">{heading}</h1>
        <p className={styles.description}>{description}</p>
      </div>
      <section aria-labelledby="placeholder-heading" className={styles.placeholder}>
        <div className={styles.placeholderHeader}>
          <div>
            <p className={styles.placeholderEyebrow}>Placeholder</p>
            <h2 id="placeholder-heading">This screen’s features are not implemented yet.</h2>
          </div>
          <span className={styles.placeholderBadge}>Planned</span>
        </div>
        <p>
          This shell only provides routing, accessibility defaults, and a global state surface for
          verification.
        </p>
        <ul className={styles.plannedList}>
          {plannedAreas.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
        {supportingContent}
      </section>
    </section>
  )
}
