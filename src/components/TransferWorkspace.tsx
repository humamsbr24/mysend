import { useEffect, useRef, useState } from 'react';
import {
  ClipboardCopy,
  ClipboardPaste,
  Download,
  ExternalLink,
  Eye,
  LayoutGrid,
  List,
  Paperclip,
  RotateCw,
  Send,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type {
  ChatMessage,
  FileViewMode,
  TransferHistoryEntry,
} from '../types';
import {
  categorizeFile,
  formatBytes,
  formatTime,
  isPreviewableFile,
  splitTextWithLinks,
} from '../utils/format';
import { FileCategoryIcon } from './FileCategoryIcon';

interface TransferWorkspaceProps {
  isConnected: boolean;
  connectedName: string | null;
  messages: ChatMessage[];
  historyById: Map<string, TransferHistoryEntry>;
  fileViewMode: FileViewMode;
  onChangeViewMode: (mode: FileViewMode) => void;
  onSendFiles: (files: FileList | File[]) => void;
  onSendMessage: (text: string, kind?: 'chat' | 'clipboard') => boolean;
  onPasteAndSend: () => void;
  onCopyText: (text: string, label?: string) => void;
  onPreviewFile: (entry: TransferHistoryEntry) => void;
  onSaveFile: (entry: TransferHistoryEntry) => void;
  onResendFile: (entry: TransferHistoryEntry) => void;
  onClearMessages: () => void;
  getBlobUrl: (historyId: string) => string | undefined;
  hasFileBlob: (historyId: string) => boolean;
  onJumpToDevices: () => void;
  compactHeader?: boolean;
}

export function TransferWorkspace({
  isConnected,
  connectedName,
  messages,
  historyById,
  fileViewMode,
  onChangeViewMode,
  onSendFiles,
  onSendMessage,
  onPasteAndSend,
  onCopyText,
  onPreviewFile,
  onSaveFile,
  onResendFile,
  onClearMessages,
  getBlobUrl,
  hasFileBlob,
  onJumpToDevices,
  compactHeader = false,
}: TransferWorkspaceProps) {
  const [composerText, setComposerText] = useState('');
  const [streamFilter, setStreamFilter] = useState<'all' | 'text' | 'files'>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const filteredMessages = messages.filter((m) => {
    if (streamFilter === 'text') return m.kind === 'chat' || m.kind === 'clipboard';
    if (streamFilter === 'files') return m.kind === 'file';
    return true;
  });

  const handleSend = () => {
    if (!composerText.trim()) return;
    if (onSendMessage(composerText, 'chat')) {
      setComposerText('');
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length) {
            onSendFiles(picked);
          }
        }}
      />
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length) {
            onSendFiles(picked);
          }
        }}
      />

      {/* Primary File Picker & Dropzone Card */}
        {!compactHeader && (
          <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            {isConnected ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/70 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <UploadCloud className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      إرسال ملفات وصور وفيديو إلى {connectedName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      اسحب الملفات وأفلتها هنا أو اختر من معرض الصور والملفات
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => mediaInputRef.current?.click()}
                    className="flex-1 sm:flex-initial min-h-[48px] px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap flex items-center justify-center gap-2"
                  >
                    <UploadCloud className="w-4 h-4" aria-hidden="true" />
                    <span>صور وفيديو</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm transition-colors whitespace-nowrap flex items-center justify-center gap-1.5"
                  >
                    <Paperclip className="w-4 h-4" aria-hidden="true" />
                    <span>ملفات</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    ابدأ جلسة نقل مباشر على الشبكة المحلية
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    افتح MySend على الآيفون والكمبيوتر، ثم اختر الجهاز من الأجهزة المحفوظة للاتصال بضغطة واحدة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onJumpToDevices}
                  className="lg:hidden min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  اختيار جهاز للاتصال
                </button>
              </div>
            )}
          </section>
        )}

      {/* Structured Chat, Clipboard & Shared Files Stream */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden">
        {/* Stream Toolbar */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1422]">
            {[
              { id: 'all' as const, label: 'الكل' },
              { id: 'files' as const, label: 'الملفات' },
              { id: 'text' as const, label: 'المحادثة والحافظة' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStreamFilter(tab.id)}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  streamFilter === tab.id
                    ? 'bg-white dark:bg-[#16243A] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onChangeViewMode('list')}
                aria-label="عرض كقائمة"
                title="عرض كقائمة"
                className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-md transition-colors ${
                  fileViewMode === 'list'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('grid')}
                aria-label="عرض كشبكة"
                title="عرض كشبكة"
                className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-md transition-colors ${
                  fileViewMode === 'grid'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearMessages}
                title="مسح المحادثة"
                aria-label="مسح المحادثة"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Messages & Files Feed */}
        <div className="p-5 space-y-4 min-h-[320px] max-h-[540px] overflow-y-auto">
          {filteredMessages.length === 0 ? (
            <div className="py-12 text-center max-w-md mx-auto">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                لا توجد رسائل أو ملفات متبادلة بعد
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                عند الاتصال بجهازك الآخر، ستظهر هنا الصور والفيديوهات والمستندات وروابط الحافظة والرسائل بشكل منظم.
              </p>
            </div>
          ) : (
            filteredMessages.map((msg) => {
              const isSent = msg.direction === 'sent';
              const attachedEntries = (msg.historyIds || [])
                .map((id) => historyById.get(id))
                .filter((x): x is TransferHistoryEntry => Boolean(x));

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isSent ? 'items-start' : 'items-end'}`}
                >
                  {/* Unboxed metadata line */}
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-1 px-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {isSent ? 'أنت' : msg.peerName}
                    </span>
                    {msg.kind === 'clipboard' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700 dark:text-teal-400 font-medium">حافظة</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatTime(msg.timestamp)}</span>
                  </div>

                  {/* Text or Clipboard Message */}
                  {(msg.kind === 'chat' || msg.kind === 'clipboard') && msg.text && (
                    <div
                      className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3 border ${
                        isSent
                          ? 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-200/80 dark:border-teal-800/60 text-slate-900 dark:text-slate-100'
                          : 'bg-slate-50 dark:bg-[#0B1422] border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {splitTextWithLinks(msg.text).map((part, idx) =>
                          part.type === 'link' ? (
                            <a
                              key={idx}
                              href={part.value}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 underline underline-offset-2 break-all hover:opacity-80"
                            >
                              <span dir="ltr">{part.value}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          ) : (
                            <span key={idx}>{part.value}</span>
                          )
                        )}
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onCopyText(msg.text || '')}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5"
                        >
                          <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>نسخ</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* File Batch Message */}
                  {msg.kind === 'file' && attachedEntries.length > 0 && (
                    <div
                      className={`w-full max-w-[95%] sm:max-w-[86%] ${
                        fileViewMode === 'grid'
                          ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                          : 'space-y-2'
                      }`}
                    >
                      {attachedEntries.map((entry) => {
                        const meta = categorizeFile(entry.fileName, entry.fileType);
                        const blobAvailable = hasFileBlob(entry.id);
                        const blobUrl = blobAvailable ? getBlobUrl(entry.id) : undefined;
                        const canPreview =
                          blobAvailable &&
                          isPreviewableFile(entry.fileName, entry.fileType, entry.fileSize);

                        return (
                          <div
                            key={entry.id}
                            className={`rounded-2xl border overflow-hidden ${
                              isSent
                                ? 'bg-teal-50/50 dark:bg-teal-950/25 border-teal-200/80 dark:border-teal-800/60'
                                : 'bg-slate-50 dark:bg-[#0B1422] border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {/* Thumbnail preview for image or video */}
                            {blobUrl && meta.category === 'image' && (
                              <button
                                type="button"
                                onClick={() => onPreviewFile(entry)}
                                className="block w-full bg-slate-100 dark:bg-slate-900 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                              >
                                <img
                                  src={blobUrl}
                                  alt={entry.fileName}
                                  className={`w-full object-cover ${
                                    fileViewMode === 'grid' ? 'h-40' : 'max-h-60'
                                  }`}
                                />
                              </button>
                            )}
                            {blobUrl && meta.category === 'video' && (
                              <button
                                type="button"
                                onClick={() => onPreviewFile(entry)}
                                className="block w-full bg-slate-950 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                              >
                                <video
                                  src={blobUrl}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className={`w-full object-contain ${
                                    fileViewMode === 'grid' ? 'h-40' : 'max-h-56'
                                  }`}
                                />
                              </button>
                            )}

                            <div className="p-3.5 flex flex-col gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                                  <FileCategoryIcon
                                    category={meta.category}
                                    fileName={entry.fileName}
                                    className="w-5 h-5"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                    {entry.fileName}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                    {meta.label} ({meta.ext}) · {formatBytes(entry.fileSize)}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => onPreviewFile(entry)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111D30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>معاينة</span>
                                  </button>
                                )}

                                {blobAvailable && (
                                  <button
                                    type="button"
                                    onClick={() => onSaveFile(entry)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>حفظ</span>
                                  </button>
                                )}

                                {blobAvailable && isConnected && (
                                  <button
                                    type="button"
                                    onClick={() => onResendFile(entry)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>إعادة إرسال</span>
                                  </button>
                                )}

                                {!blobAvailable && (
                                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                    من جلسة سابقة
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={streamEndRef} />
        </div>

        {/* Multi-message Chat & Clipboard Composer */}
        <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1726]">
          <div className="flex items-end gap-2">
            <button
              type="button"
              disabled={!isConnected}
              onClick={() => fileInputRef.current?.click()}
              title="إرفاق ملفات"
              aria-label="إرفاق ملفات"
              className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111D30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0"
            >
              <Paperclip className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              disabled={!isConnected}
              onClick={onPasteAndSend}
              title="لصق وإرسال الحافظة"
              aria-label="لصق وإرسال الحافظة"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111D30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0"
            >
              <ClipboardPaste className="w-4.5 h-4.5" />
            </button>

            <textarea
              rows={1}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              disabled={!isConnected}
              placeholder={
                isConnected
                  ? 'اكتب رسالة أو الصق رابطاً…'
                  : 'اتصل بجهاز أولاً للإرسال'
              }
              className="min-w-0 flex-1 min-h-[44px] max-h-32 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111D30] text-sm text-slate-900 dark:text-slate-100 resize-y focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50"
            />

            <button
              type="button"
              disabled={!isConnected || !composerText.trim()}
              onClick={handleSend}
              aria-label="إرسال"
              className="min-w-[44px] min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">إرسال</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
