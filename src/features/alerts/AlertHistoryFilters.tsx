import type { FormEvent, RefObject } from 'react'
import { Collapse } from 'antd'
import {
  ALERT_CATEGORY_LABELS,
  ALERT_CATEGORY_ORDER,
  ALERT_PRIORITY_ORDER,
  getAlertPriorityPresentation,
} from './alertPresentation'
import {
  isAlertQueryActive,
  type AlertCategoryFilter,
  type AlertPriorityFilter,
  type AlertQuery,
  type AlertStatusFilter,
} from './alertQuery'
import styles from './AlertHistoryFilters.module.css'

interface AlertHistoryFiltersProps {
  readonly query: AlertQuery
  readonly visibleCount: number
  readonly totalCount: number
  readonly searchInputRef: RefObject<HTMLInputElement | null>
  readonly onQueryChange: (query: AlertQuery) => void
}

const PRIORITY_FILTERS: readonly AlertPriorityFilter[] = ['all', ...ALERT_PRIORITY_ORDER]
const CATEGORY_FILTERS: readonly AlertCategoryFilter[] = ['all', ...ALERT_CATEGORY_ORDER]
const STATUS_FILTERS: readonly AlertStatusFilter[] = ['all', 'new', 'acknowledged']

const PRIORITY_LABELS: Record<AlertPriorityFilter, string> = {
  all: 'All priorities',
  info: getAlertPriorityPresentation('info').label,
  warning: getAlertPriorityPresentation('warning').label,
  critical: getAlertPriorityPresentation('critical').label,
}

const CATEGORY_LABELS: Record<AlertCategoryFilter, string> = {
  all: 'All categories',
  ...ALERT_CATEGORY_LABELS,
}

const STATUS_LABELS: Record<AlertStatusFilter, string> = {
  all: 'All statuses',
  new: 'New',
  acknowledged: 'Acknowledged',
}

export function AlertHistoryFilters({
  query,
  visibleCount,
  totalCount,
  searchInputRef,
  onQueryChange,
}: AlertHistoryFiltersProps) {
  const active = isAlertQueryActive(query)

  const handleSearch = (event: FormEvent<HTMLInputElement>) => {
    onQueryChange({ ...query, query: event.currentTarget.value })
  }

  const reset = () => {
    onQueryChange({ priority: 'all', category: 'all', status: 'all', query: '' })
    searchInputRef.current?.focus()
  }

  return (
    <div className={styles.filters}>
      <div className={styles.searchRow}>
        <label className={styles.searchLabel} htmlFor="alert-search">
          Alert search
        </label>
        <input
          autoComplete="off"
          className={styles.search}
          id="alert-search"
          onChange={handleSearch}
          placeholder="Message, vehicle, category"
          ref={searchInputRef}
          type="search"
          value={query.query}
        />
        <button disabled={!active} onClick={reset} type="button">
          Reset filters
        </button>
      </div>
      <div aria-label="Priority filter" className={styles.chipGroup} role="group">
        {PRIORITY_FILTERS.map((priority) => (
          <button
            aria-pressed={query.priority === priority}
            data-priority={priority}
            data-testid={`alert-priority-filter-${priority}`}
            key={priority}
            onClick={() => onQueryChange({ ...query, priority })}
            type="button"
          >
            {PRIORITY_LABELS[priority]}
          </button>
        ))}
      </div>
      <Collapse
        className={styles.moreFilters}
        ghost
        items={[{
          key: 'more',
          label: query.category === 'all' && query.status === 'all'
            ? 'More filters'
            : 'More filters · active',
          children: (
            <div className={styles.advancedGroups}>
              <div aria-label="Category filter" className={styles.chipGroup} role="group">
                {CATEGORY_FILTERS.map((category) => (
                  <button
                    aria-pressed={query.category === category}
                    data-category={category}
                    data-testid={`alert-category-filter-${category}`}
                    key={category}
                    onClick={() => onQueryChange({ ...query, category })}
                    type="button"
                  >
                    {CATEGORY_LABELS[category]}
                  </button>
                ))}
              </div>
              <div aria-label="Acknowledgement filter" className={styles.chipGroup} role="group">
                {STATUS_FILTERS.map((status) => (
                  <button
                    aria-pressed={query.status === status}
                    data-status={status}
                    data-testid={`alert-status-filter-${status}`}
                    key={status}
                    onClick={() => onQueryChange({ ...query, status })}
                    type="button"
                  >
                    {STATUS_LABELS[status]}
                  </button>
                ))}
              </div>
            </div>
          ),
        }]}
        size="small"
      />
      <p aria-live="polite" className={styles.count} data-testid="alert-filter-count">
        Showing {visibleCount} of {totalCount}
      </p>
    </div>
  )
}
