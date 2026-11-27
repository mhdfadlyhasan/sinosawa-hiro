import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="page error-page">
          <div className="panel error-panel">
            <p className="eyebrow">Something broke</p>
            <h1>The run hit a wall.</h1>
            <p className="lede">
              Reload to get back to the trainer. Your saved records and glyph
              stats stay on this device.
            </p>
            <pre className="error-detail">{this.state.error.message}</pre>
            <button
              type="button"
              className="primary-button"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
