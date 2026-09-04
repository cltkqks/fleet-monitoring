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
            <h2 id="placeholder-heading">이 화면의 기능은 아직 구현되지 않았습니다.</h2>
          </div>
          <span className={styles.placeholderBadge}>계획됨</span>
        </div>
        <p>
          현재는 라우팅, 접근성 기본값, 전역 상태 표면을 검증하기 위한 구조만 제공합니다.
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
