import type { FormEvent, RefObject } from 'react'
import {
  OPERATION_STATUS_LABELS,
  OPERATION_STATUS_ORDER,
} from './operationsPresentation'
import {
  isOperationsQueryActive,
  type OperationStatusFilter,
  type OperationsQuery,
} from './operationsQuery'
import styles from './OperationsFilters.module.css'

interface OperationsFiltersProps {
  readonly query: OperationsQuery
  readonly visibleCount: number
  readonly totalCount: number
  readonly searchInputRef: RefObject<HTMLInputElement | null>
  readonly onQueryChange: (query: OperationsQuery) => void
}

const STATUS_FILTERS: readonly OperationStatusFilter[] = ['all', ...OPERATION_STATUS_ORDER]

const STATUS_FILTER_LABELS: Record<OperationStatusFilter, string> = {
  all: '전체 상태',
  ...OPERATION_STATUS_LABELS,
}

export function OperationsFilters({
  query,
  visibleCount,
  totalCount,
  searchInputRef,
  onQueryChange,
}: OperationsFiltersProps) {
  const active = isOperationsQueryActive(query)

  const handleSearch = (event: FormEvent<HTMLInputElement>) => {
    onQueryChange({ ...query, query: event.currentTarget.value })
  }

  const reset = () => {
    onQueryChange({ status: 'all', query: '' })
    searchInputRef.current?.focus()
  }

  return (
    <div className={styles.filters}>
      <div className={styles.searchRow}>
        <label className={styles.searchLabel} htmlFor="operations-search">
          정비 검색
        </label>
        <input
          autoComplete="off"
          className={styles.search}
          id="operations-search"
          onChange={handleSearch}
          placeholder="제목, 차량, 상태"
          ref={searchInputRef}
          type="search"
          value={query.query}
        />
        <button disabled={!active} onClick={reset} type="button">
          필터 초기화
        </button>
      </div>
      <div aria-label="정비 상태 필터" className={styles.chipGroup} role="group">
        {STATUS_FILTERS.map((status) => (
          <button
            aria-pressed={query.status === status}
            data-status={status}
            data-testid={`operation-status-filter-${status}`}
            key={status}
            onClick={() => onQueryChange({ ...query, status })}
            type="button"
          >
            {STATUS_FILTER_LABELS[status]}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={styles.count} data-testid="operation-filter-count">
        {totalCount}건 중 {visibleCount}건 표시
      </p>
    </div>
  )
}
