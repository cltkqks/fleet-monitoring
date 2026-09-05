import { Link } from 'react-router-dom'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  return (
    <section aria-labelledby="not-found-heading" className={styles.page}>
      <p className={styles.code}>404</p>
      <h1 id="not-found-heading">That screen could not be found.</h1>
      <p>Check the address or return to the fleet screen.</p>
      <Link className={styles.link} to="/fleet">
        Back to fleet
      </Link>
    </section>
  )
}
