import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedFriendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error) {
          parsedFriendly = `${parsed.error} (${parsed.operationType} -> ${parsed.path || 'database'})`;
        }
      } catch {
        // Not JSON, keep raw message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F5F0] dark:bg-[#11100F] p-6 text-right">
          <div className="max-w-lg w-full bg-white dark:bg-[#1B1917] border border-stone-200 dark:border-stone-800 rounded-xl p-8 shadow-sm">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-3">
              تعذّر إكمال العملية المطلوبة
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mb-6 break-words">
              {parsedFriendly}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-5 py-2.5 text-sm font-medium bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
