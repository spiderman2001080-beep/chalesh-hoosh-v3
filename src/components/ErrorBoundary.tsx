import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'خطای ناشناخته در اجرای بازی',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Chalesh Hoosh ErrorBoundary caught:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('chalesh_hoosh_progress_v1');
      window.localStorage.removeItem('chalesh_hoosh_settings_v1');
    } catch {
      // Ignore restricted storage errors
    }
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="flex min-h-dvh w-full items-center justify-center bg-[#1e114d] px-4 py-8 text-white"
      >
        <div className="glass-stage w-full max-w-md rounded-3xl p-6 text-center space-y-4">
          <h1 className="text-2xl font-black text-amber-300">
            خطایی در اجرای «چالش هوش» رخ داد
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
            ممکن است حافظه موقت مرورگر یا ارتباط شبکه دچار اختلال شده باشد. با دکمه زیر صفحه را دوباره بارگذاری کن:
          </p>
          {this.state.errorMessage && (
            <div
              dir="ltr"
              className="rounded-2xl border border-rose-300/40 bg-rose-950/60 p-3 text-left text-[11px] font-mono text-rose-100 break-words max-h-28 overflow-auto"
            >
              {this.state.errorMessage}
            </div>
          )}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-3d btn-3d-gold min-h-[48px] w-full rounded-2xl text-sm font-black"
            >
              بارگذاری مجدد بازی
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="btn-3d btn-3d-purple min-h-[46px] w-full rounded-2xl text-xs font-extrabold"
            >
              پاک‌سازی حافظه موقت محلی و شروع تازه
            </button>
          </div>
        </div>
      </div>
    );
  }
}
