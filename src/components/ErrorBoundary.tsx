/**
 * Last-resort crash screen. Without it, React unmounts the whole app on an
 * uncaught render error and the player is left with a blank page.
 */

import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react'
import { clearAutoSave } from '../engine/saveLoad'
import styles from './ErrorBoundary.module.css'

interface ErrorBoundaryProps {
  children: ReactNode
  /** Injected for tests; defaults to removing the stored auto-save. */
  onDiscardAutoSave?: () => void
}

interface ErrorBoundaryState {
  error: Error | null
  /** Bumped on recovery so the app remounts from a clean slate (the main menu). */
  resetKey: number
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, resetKey: 0 }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uncaught render error:', error, info.componentStack)
  }

  private returnToMenu = () => {
    this.setState(({ resetKey }) => ({ error: null, resetKey: resetKey + 1 }))
  }

  private discardAutoSave = () => {
    ;(this.props.onDiscardAutoSave ?? clearAutoSave)()
    this.returnToMenu()
  }

  render() {
    const { error, resetKey } = this.state
    if (!error) return <Fragment key={resetKey}>{this.props.children}</Fragment>

    return (
      <main className={styles.screen}>
        <section className={styles.card} role="alert" aria-labelledby="crash-title">
          <h1 id="crash-title" className={styles.title}>The expedition has run into trouble</h1>
          <p>
            Something went wrong and the game could not continue. Your last
            auto-save is still available from the main menu. If the problem
            happens again when you continue, discard the auto-save and start
            a new game.
          </p>
          <p className={styles.detail}>{error.message}</p>
          <div className={styles.actions}>
            <button className={styles.button} onClick={this.returnToMenu}>
              Return to Main Menu
            </button>
            <button className={styles.button} onClick={this.discardAutoSave}>
              Discard Auto-Save
            </button>
          </div>
        </section>
      </main>
    )
  }
}
