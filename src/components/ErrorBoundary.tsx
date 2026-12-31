import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error.' };
  }

  componentDidCatch(error: Error): void {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-light-surface p-gutter-md">
          <div className="max-w-md w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <AlertTriangle className="w-10 h-10 text-light-secondary" aria-hidden="true" />
            <h1 className="font-title text-title-lg text-light-on-surface">
              Something went wrong
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant break-words max-w-full">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
