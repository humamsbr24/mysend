import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'خطأ غير متوقع' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MySend UI Error:', error, info);
  }

  handleReset = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      localStorage.removeItem('ms_settings_v2');
      localStorage.removeItem('ms_trust_v2');
      localStorage.removeItem('ms_history_v2');
      localStorage.removeItem('ms_messages_v2');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen flex items-center justify-center p-6 bg-[#F4F7FA] dark:bg-[#0B1422] text-slate-900 dark:text-slate-100"
      >
        <div className="max-w-md w-full bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4">
          <h1 className="text-lg font-bold">تعذّر عرض واجهة MySend</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
            {this.state.message}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              إعادة التحميل
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold"
            >
              إصلاح البيانات وإعادة التشغيل
            </button>
          </div>
        </div>
      </div>
    );
  }
}
