import { Link, NavLink } from 'react-router-dom'
import styles from './Header.module.css'

const navigationItems = [
  { to: '/fleet', label: '관제' },
  { to: '/insights', label: '알림·분석' },
  { to: '/operations', label: '운영' },
]

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.content}>
        <Link aria-label="Fleet Monitoring 홈" className={styles.brand} to="/fleet">
          <span aria-hidden="true" className={styles.brandMark}>
            FM
          </span>
          <span>Fleet Monitoring</span>
        </Link>
        <nav aria-label="주 내비게이션">
          <ul className={styles.navigationList}>
            {navigationItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  className={({ isActive }) =>
                    isActive ? `${styles.navigationLink} ${styles.active}` : styles.navigationLink
                  }
                  to={item.to}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
