import type { FormEvent, RefObject } from 'react'
import { getStatusCatalogEntry } from '../../presentation/statusCatalog'
import type { HealthFilter, VehicleQuery } from './vehicleQuery'
import { HEALTH_FILTER_ORDER, isQueryActive } from './vehicleQuery'
import styles from './VehicleFilters.module.css'

interface VehicleFiltersProps {
  readonly query: VehicleQuery
  readonly visibleCount: number
  readonly totalCount: number
  readonly searchInputRef: RefObject<HTMLInputElement | null>
  readonly onQueryChange: (query: VehicleQuery) => void
}

const FILTER_LABELS: Record<HealthFilter, string> = {
  all: 'All',
  normal: getStatusCatalogEntry('normal').label,
  warning: getStatusCatalogEntry('warning').label,
  critical: getStatusCatalogEntry('critical').label,
  offline: getStatusCatalogEntry('offline').label,
}

export function VehicleFilters({
  query,
  visibleCount,
  totalCount,
  searchInputRef,
  onQueryChange,
}: VehicleFiltersProps) {
  const active = isQueryActive(query)

  const handleSearch = (event: FormEvent<HTMLInputElement>) => {
    onQueryChange({ ...query, query: event.currentTarget.value })
  }

  const reset = () => {
    onQueryChange({ health: 'all', query: '' })
    searchInputRef.current?.focus()
  }

  return (
    <div className={styles.filters}>
      <div className={styles.searchRow}>
        <label className={styles.searchLabel} htmlFor="vehicle-search">
          Vehicle search
        </label>
        <input
          autoComplete="off"
          className={styles.search}
          id="vehicle-search"
          onChange={handleSearch}
          placeholder="ID or name"
          ref={searchInputRef}
          type="search"
          value={query.query}
        />
        <button disabled={!active} onClick={reset} type="button">
          Reset filters
        </button>
      </div>
      <div aria-label="Status filter" className={styles.healthGroup} role="group">
        {HEALTH_FILTER_ORDER.map((health) => (
          <button
            aria-pressed={query.health === health}
            data-health={health}
            data-testid={`health-filter-${health}`}
            key={health}
            onClick={() => onQueryChange({ ...query, health })}
            type="button"
          >
            {FILTER_LABELS[health]}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={styles.count} data-testid="vehicle-filter-count">
        Showing {visibleCount} of {totalCount} on list and map
      </p>
    </div>
  )
}
