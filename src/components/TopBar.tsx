import { History, MessageSquare, Send, Settings } from 'lucide-react';
import type { ActiveTab, ConnectionState } from '../types';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  connectionState: ConnectionState;
  connectedName: string | null;
  onDisconnect: () => void;
  onJumpToDevices: () => void;
  historyCount: number;
}

export function TopBar({
  activeTab,
  onSelectTab,
  connectionState,
  connectedName,
  onDisconnect,
  onJumpToDevices,
  historyCount,
}: TopBarProps) {
  const isConnected = connectionState === 'connected';
  const isBusy = connectionState === 'connecting' || connectionState === 'reconnecting' || connectionState === 'initializing';

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'transfer', label: 'النقل والمحادثة' },
    { id: 'history', label: historyCount > 0 ? `السجل (${historyCount})` : 'سجل النقل' },
    { id: 'devices', label: 'الأجهزة المحفوظة' },
    { id: 'settings', label: 'الإعدادات' },
  ];

  return (
    <>
      {/* Desktop Top Bar (3-zone contract: Brand — Nav Links — Primary Action) */}
      <header className="hidden lg:block sticky top-0 z-30 bg-white/90 dark:bg-[#0B1422]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('transfer');
            }}
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            MySend
          </a>

          <nav className="flex items-center gap-7" aria-label="التنقل الرئيسي">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-teal-700 dark:text-teal-400 border-teal-600 dark:border-teal-400'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            {isConnected ? (
              <button
                type="button"
                onClick={onDisconnect}
                className="min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium bg-teal-600 hover:bg-teal-700 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <span className="w-2 h-2 rounded-full bg-white dark:bg-slate-950" aria-hidden="true" />
                <span className="truncate max-w-[180px]">متصل بـ {connectedName} · قطع</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onJumpToDevices}
                className="min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {isBusy ? 'جارٍ التجهيز…' : 'ربط جهاز'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-[#0B1422]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="px-4 h-13 flex items-center justify-between gap-3">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            MySend
          </span>

          <div className="flex items-center gap-2 min-w-0">
            {isConnected ? (
              <button
                type="button"
                onClick={onDisconnect}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950 flex items-center gap-1.5 whitespace-nowrap max-w-[200px]"
              >
                <span className="w-2 h-2 rounded-full bg-white dark:bg-slate-950 shrink-0" aria-hidden="true" />
                <span className="truncate">{connectedName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('transfer')}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    connectionState === 'ready'
                      ? 'bg-teal-500'
                      : connectionState === 'error'
                        ? 'bg-rose-500'
                        : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{connectionState === 'ready' ? 'جاهز للاتصال' : isBusy ? 'يتصل…' : 'غير متصل'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb Navigation Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0B1422]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-15">
          {[
            { id: 'transfer' as ActiveTab, label: 'إرسال', icon: Send },
            { id: 'chat' as ActiveTab, label: 'المحادثة', icon: MessageSquare },
            { id: 'history' as ActiveTab, label: 'السجل', icon: History },
            { id: 'settings' as ActiveTab, label: 'الإعدادات', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" aria-hidden="true" />
                <span className="whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
