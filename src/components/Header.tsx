import { Link, NavLink } from 'react-router-dom'
import styles from './Header.module.css'

const navigationItems = [
  { to: '/fleet', label: 'Fleet' },
  { to: '/insights', label: 'Insights' },
  { to: '/operations', label: 'Operations' },
]

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.content}>
        <Link aria-label="Fleet Monitoring home" className={styles.brand} to="/fleet">
          <span aria-hidden="true" className={styles.brandMark}>
            FM
          </span>
          <span>Fleet Monitoring</span>
        </Link>
        <nav aria-label="Main navigation">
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
