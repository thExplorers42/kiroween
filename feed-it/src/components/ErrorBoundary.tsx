import { Component, type ReactNode } from 'react'

/** If something breaks, keep the person's data safe and offer a reload instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="boot crash">
        <div className="card empty">
          <h2>Morsel tripped over a crumb.</h2>
          <p>Something on this screen broke. Your photos and log are still saved on this device.</p>
          <button className="btn primary" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </main>
    )
  }
}
