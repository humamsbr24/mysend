import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Download,
  Eye,
  RotateCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { TransferHistoryEntry } from '../types';
import {
  categorizeFile,
  formatBytes,
  formatDateTime,
  isPreviewableFile,
} from '../utils/format';
import { FileCategoryIcon } from './FileCategoryIcon';

interface HistoryViewProps {
  history: TransferHistoryEntry[];
  isConnected: boolean;
  onPreview: (entry: TransferHistoryEntry) => void;
  onSave: (entry: TransferHistoryEntry) => void;
  onResend: (entry: TransferHistoryEntry) => void;
  onClearHistory: () => void;
  hasFileBlob: (id: string) => boolean;
}

type HistoryFilter = 'all' | 'sent' | 'received' | 'failed';

export function HistoryView({
  history,
  isConnected,
  onPreview,
  onSave,
  onResend,
  onClearHistory,
  hasFileBlob,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    const success = history.filter((h) => h.status === 'success').length;
    const failed = history.length - success;
    return { total: history.length, success, failed };
  }, [history]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((entry) => {
      if (filter === 'sent' && entry.direction !== 'sent') return false;
      if (filter === 'received' && entry.direction !== 'received') return false;
      if (filter === 'failed' && entry.status === 'success') return false;
      if (q) {
        return (
          entry.fileName.toLowerCase().includes(q) ||
          entry.peerName.toLowerCase().includes(q) ||
          entry.peerCode.includes(q)
        );
      }
      return true;
    });
  }, [filter, history, query]);

  return (
    <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            سجل عمليات النقل
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            إجمالي {stats.total} عملية · {stats.success} ناجحة · {stats.failed} ملغاة أو مرفوضة
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-900/60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>مسح السجل</span>
          </button>
        )}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1422] overflow-x-auto">
          {[
            { id: 'all' as const, label: 'الكل' },
            { id: 'sent' as const, label: 'المرسلة' },
            { id: 'received' as const, label: 'المستلمة' },
            { id: 'failed' as const, label: 'الملغاة والمرفوضة' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white dark:bg-[#16243A] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search
            className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث باسم الملف أو الجهاز…"
            className="w-full min-h-[40px] pr-9 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      </div>

      {/* History Rows */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {history.length === 0 ? 'سجل النقل فارغ حالياً' : 'لا توجد عمليات تطابق البحث'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تُحفظ هنا كل الملفات المرسلة والمستلمة مع حالتها وتاريخها وإمكانية إعادة الإرسال.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {filtered.map((entry) => {
            const meta = categorizeFile(entry.fileName, entry.fileType);
            const blobAvailable = hasFileBlob(entry.id);
            const canPreview =
              blobAvailable &&
              isPreviewableFile(entry.fileName, entry.fileType, entry.fileSize);

            return (
              <div
                key={entry.id}
                className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-[#0B1422] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                    <FileCategoryIcon
                      category={meta.category}
                      fileName={entry.fileName}
                      className="w-5 h-5"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {entry.fileName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {entry.direction === 'sent' ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                        ) : (
                          <ArrowDownLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                        )}
                        <span>{entry.direction === 'sent' ? `إلى ${entry.peerName}` : `من ${entry.peerName}`}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(entry.fileSize)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTime(entry.timestamp)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 shrink-0">
                  {/* Explicit Status Text + Icon */}
                  <div className="text-xs font-medium flex items-center gap-1">
                    {entry.status === 'success' ? (
                      <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>ناجحة</span>
                      </span>
                    ) : entry.status === 'rejected' ? (
                      <span className="text-rose-700 dark:text-rose-400 flex items-center gap-1">
                        <Ban className="w-4 h-4" aria-hidden="true" />
                        <span>مرفوضة</span>
                      </span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400 flex items-center gap-1">
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>ملغاة</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canPreview && (
                      <button
                        type="button"
                        onClick={() => onPreview(entry)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>معاينة</span>
                      </button>
                    )}

                    {blobAvailable && entry.status === 'success' && (
                      <button
                        type="button"
                        onClick={() => onSave(entry)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>حفظ</span>
                      </button>
                    )}

                    {blobAvailable && (
                      <button
                        type="button"
                        disabled={!isConnected}
                        onClick={() => onResend(entry)}
                        title={
                          isConnected
                            ? 'إعادة إرسال هذا الملف للجهاز المتصل'
                            : 'اتصل بجهاز لإعادة الإرسال'
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إعادة إرسال</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
