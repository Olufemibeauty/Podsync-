import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6f7f5] px-4">
          <div className="max-w-md w-full rounded-3xl bg-white p-6 border border-slate-200/80 shadow-sm text-center">
            <h2 className="text-lg font-bold text-slate-900">Something interrupted sync</h2>
            <p className="mt-2 text-sm text-slate-600 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#16C765] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
            >
              Reload PodSync
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
