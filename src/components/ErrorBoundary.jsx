import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('UI error:', error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--paper)' }}>
        <div className="card empty err" style={{ maxWidth: 460 }}>
          <div className="ico"><AlertTriangle size={26} /></div><h2>Something went wrong</h2>
          <p>An unexpected error stopped this page from loading. Your data is safe.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Reload page</button>
            <a className="btn btn-secondary" href="/">Go to home</a>
          </div>
        </div>
      </div>
    );
  }
}
