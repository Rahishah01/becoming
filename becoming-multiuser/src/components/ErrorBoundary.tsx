import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading your world.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error?.includes('Missing or insufficient permissions')) {
          friendly = 'You do not have permission to access this data. Please sign in again.';
        } else if (parsed.error?.includes('Quota exceeded')) {
          friendly = 'Daily cloud storage quota reached. Your quota will reset tomorrow.';
        }
      } catch {
        // Keep friendly fallback message
      }

      return (
        <div className="min-h-screen bg-night text-ivory flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-night-elevated border border-ivory/15 p-8 text-center space-y-4">
            <p className="font-wordmark text-3xl text-ivory">becoming.</p>
            <h1 className="font-display text-2xl font-semibold text-ivory">
              We hit a snag
            </h1>
            <p className="text-sm text-muted leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-lime text-night text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
