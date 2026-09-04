import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import styles from './ErrorBoundary.module.css'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false }

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // An observability adapter will be added with the application data layer.
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className={styles.fallback} id="main-content">
          <section aria-labelledby="error-heading" className={styles.panel} role="alert">
            <p className={styles.eyebrow}>Application error</p>
            <h1 id="error-heading">화면을 표시할 수 없습니다.</h1>
            <p>잠시 후 다시 시도해 주세요. 문제가 계속되면 운영 담당자에게 알려주세요.</p>
            <button onClick={() => window.location.reload()} type="button">
              새로 고침
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
