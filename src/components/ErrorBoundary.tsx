import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('BILIONMAIL crashed:', error, info);
    }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="crash-screen">
          <div className="glass-card crash-card">
            <img src="/icon-192.png" alt="" width={72} height={72} className="crash-logo" />
            <h1>Something glitched.</h1>
            <p>BILIONMAIL hit an unexpected error. Reloading usually fixes it instantly.</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload BILIONMAIL
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
