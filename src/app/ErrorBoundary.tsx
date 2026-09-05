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
            <h1 id="error-heading">This screen could not be displayed.</h1>
            <p>Try again in a moment. If the problem continues, tell the operations owner.</p>
            <button onClick={() => window.location.reload()} type="button">
              Reload
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
