import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Info,
  RotateCw,
  X,
  XCircle,
} from 'lucide-react';
import type { IncomingOffer, ToastItem, TransferHistoryEntry } from '../types';
import { categorizeFile, formatBytes, isTextPreviewable } from '../utils/format';
import { FileCategoryIcon } from './FileCategoryIcon';

interface IncomingOfferModalProps {
  offer: IncomingOffer | null;
  onRespond: (accept: boolean) => void;
}

export function IncomingOfferModal({ offer, onRespond }: IncomingOfferModalProps) {
  if (!offer) return null;
  const totalSize = offer.files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-offer-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="incoming-offer-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              طلب إرسال ملفات من {offer.peerName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {offer.files.length} {offer.files.length === 1 ? 'ملف' : 'ملفات'} · الإجمالي{' '}
              {formatBytes(totalSize)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRespond(false)}
            aria-label="رفض وإغلاق"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 max-h-60 overflow-y-auto">
          {offer.files.map((f, idx) => {
            const meta = categorizeFile(f.name, f.type);
            return (
              <div key={`${f.name}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileCategoryIcon category={meta.category} fileName={f.name} className="w-4.5 h-4.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {f.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{meta.label}</div>
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 shrink-0">
                  {formatBytes(f.size)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 pb-safe">
          <button
            type="button"
            onClick={() => onRespond(false)}
            className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            رفض
          </button>
          <button
            type="button"
            onClick={() => onRespond(true)}
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 text-sm font-semibold transition-colors flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>قبول واستلام</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface FilePreviewModalProps {
  entry: TransferHistoryEntry | null;
  blob: Blob | undefined;
  blobUrl: string | undefined;
  isConnected: boolean;
  onClose: () => void;
  onSave: (entry: TransferHistoryEntry) => void;
  onResend: (entry: TransferHistoryEntry) => void;
}

export function FilePreviewModal({
  entry,
  blob,
  blobUrl,
  isConnected,
  onClose,
  onSave,
  onResend,
}: FilePreviewModalProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    setVideoError(false);
    let active = true;
    if (!entry || !blob) {
      setTextContent(null);
      return;
    }
    if (isTextPreviewable(entry.fileName, entry.fileType, entry.fileSize)) {
      blob.text().then((txt) => {
        if (active) setTextContent(txt);
      });
    } else {
      setTextContent(null);
    }
    return () => {
      active = false;
    };
  }, [blob, entry]);

  useEffect(() => {
    if (!entry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, onClose]);

  if (!entry || !blob || !blobUrl) return null;
  const meta = categorizeFile(entry.fileName, entry.fileType);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-file-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <FileCategoryIcon category={meta.category} fileName={entry.fileName} className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h2
                id="preview-file-title"
                className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                {entry.fileName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {meta.label} ({meta.ext}) · {formatBytes(entry.fileSize)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-50 dark:bg-[#0B1422] flex items-center justify-center min-h-[280px]">
          {meta.category === 'image' && (
            <img
              src={blobUrl}
              alt={entry.fileName}
              className="max-w-full max-h-[65vh] rounded-xl object-contain"
            />
          )}

          {meta.category === 'video' && (
            videoError ? (
              <div className="w-full max-w-md p-6 bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl text-center space-y-3">
                <FileCategoryIcon category="video" fileName={entry.fileName} className="w-10 h-10 mx-auto" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  تعذّر تشغيل معاينة الفيديو داخل المتصفح
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  بعض فيديوهات الآيفون (HEVC / MOV) تتطلب حفظ الملف أولاً لتشغيلها عبر مشغل الجهاز.
                </p>
              </div>
            ) : (
              <video
                src={blobUrl}
                controls
                playsInline
                onError={() => setVideoError(true)}
                className="max-w-full max-h-[65vh] rounded-xl bg-black"
              />
            )
          )}

          {meta.category === 'audio' && (
            <div className="w-full max-w-md p-6 bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl text-center space-y-4">
              <FileCategoryIcon category="audio" fileName={entry.fileName} className="w-10 h-10 mx-auto" />
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {entry.fileName}
              </div>
              <audio src={blobUrl} controls className="w-full" />
            </div>
          )}

          {meta.category === 'pdf' && (
            <iframe
              src={blobUrl}
              title={entry.fileName}
              className="w-full h-[65vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
            />
          )}

          {textContent !== null && (
            <pre
              dir="auto"
              className="w-full max-h-[65vh] overflow-auto p-4 rounded-xl bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-mono-tabular text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words"
            >
              {textContent}
            </pre>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2.5">
          {isConnected && (
            <button
              type="button"
              onClick={() => {
                onResend(entry);
                onClose();
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5"
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>إعادة إرسال</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSave(entry)}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 text-sm font-semibold transition-colors flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>حفظ الملف</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-16 left-4 right-4 sm:left-6 sm:right-auto sm:w-96 z-50 space-y-2 pointer-events-none"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'error'
              ? XCircle
              : t.tone === 'warning'
                ? AlertTriangle
                : Info;
        const iconColor =
          t.tone === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : t.tone === 'error'
              ? 'text-rose-600 dark:text-rose-400'
              : t.tone === 'warning'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-teal-600 dark:text-teal-400';

        return (
          <div
            key={t.id}
            className="pointer-events-auto bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 shadow-lg flex items-start gap-3"
          >
            <Icon className={`w-4.5 h-4.5 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.title}</div>
              {t.description && (
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
