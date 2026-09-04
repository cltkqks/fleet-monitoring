import { Link } from 'react-router-dom'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  return (
    <section aria-labelledby="not-found-heading" className={styles.page}>
      <p className={styles.code}>404</p>
      <h1 id="not-found-heading">요청한 화면을 찾을 수 없습니다.</h1>
      <p>주소를 확인하거나 관제 화면으로 돌아가세요.</p>
      <Link className={styles.link} to="/fleet">
        관제로 돌아가기
      </Link>
    </section>
  )
}
