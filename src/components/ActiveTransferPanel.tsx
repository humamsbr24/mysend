import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Clock, X } from 'lucide-react';
import type { ActiveTransferState } from '../types';
import { categorizeFile, formatBytes, formatEta, formatSpeed } from '../utils/format';
import { FileCategoryIcon } from './FileCategoryIcon';

interface ActiveTransferPanelProps {
  transfer: ActiveTransferState;
  onCancel: () => void;
}

export function ActiveTransferPanel({ transfer, onCancel }: ActiveTransferPanelProps) {
  const overallPercent = Math.min(
    100,
    Math.round((transfer.transferredBytes / (transfer.totalBytes || 1)) * 100)
  );
  const remainingBytes = Math.max(0, transfer.totalBytes - transfer.transferredBytes);
  const currentFile = transfer.files[transfer.currentFileIndex] || transfer.files[0];

  return (
    <section
      aria-label="حالة النقل الحالية"
      className="bg-white dark:bg-[#111D30] border border-teal-200 dark:border-teal-800/70 rounded-2xl p-5 mb-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            {transfer.direction === 'send' ? (
              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
            ) : (
              <ArrowDownLeft className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {transfer.waitingApproval
                ? `بانتظار موافقة ${transfer.peerName}…`
                : transfer.direction === 'send'
                  ? `جارٍ الإرسال إلى ${transfer.peerName}`
                  : `جارٍ الاستلام من ${transfer.peerName}`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {transfer.waitingApproval
                ? `${transfer.files.length} ملف · ${formatBytes(transfer.totalBytes)}`
                : `الملف الجاري: ${currentFile?.name || ''}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>إلغاء</span>
        </button>
      </div>

      {!transfer.waitingApproval && (
        <>
          {/* Live Telemetry Metrics */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">سرعة النقل</div>
              <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 font-mono-tabular mt-0.5">
                {formatSpeed(transfer.speedBytesPerSec)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">المنقول · المتبقي</div>
              <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                {formatBytes(transfer.transferredBytes)}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  / {formatBytes(remainingBytes)}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الوقت المتبقي</div>
              <div className="text-sm sm:text-base font-bold text-teal-700 dark:text-teal-400 tabular-nums mt-0.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{formatEta(transfer.etaSeconds)}</span>
              </div>
            </div>
          </div>

          {/* Overall Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                الإجمالي ({transfer.files.filter((f) => f.status === 'done').length} من{' '}
                {transfer.files.length})
              </span>
              <span className="font-mono-tabular font-semibold text-teal-700 dark:text-teal-400">
                {overallPercent}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-teal-600 dark:bg-teal-400 transition-[width] duration-150"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>
        </>
      )}

      {/* Per-File Independent Progress List */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
        {transfer.files.map((file) => {
          const pct =
            file.status === 'done'
              ? 100
              : Math.min(100, Math.round((file.transferred / (file.size || 1)) * 100));
          const { category, label } = categorizeFile(file.name, file.type);

          return (
            <div key={`${file.index}-${file.name}`} className="py-2.5 first:pt-1 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileCategoryIcon category={category} fileName={file.name} className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {file.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {label} · {formatBytes(file.transferred)} / {formatBytes(file.size)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 text-xs font-mono-tabular">
                  {file.status === 'done' ? (
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-sans font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>مكتمل</span>
                    </span>
                  ) : file.status === 'active' ? (
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{pct}%</span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 font-sans">بالانتظار</span>
                  )}
                </div>
              </div>

              <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    file.status === 'done'
                      ? 'bg-emerald-500'
                      : 'bg-teal-600 dark:bg-teal-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
