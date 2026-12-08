import { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ClipboardPaste,
  Copy,
  FileUp,
  ImagePlus,
  Link2,
  MessageSquare,
  RefreshCw,
  Unplug,
} from 'lucide-react';
import type {
  ActiveTransferState,
  ConnectionState,
  DeviceKind,
  TrustedDevice,
} from '../types';
import { normalizeDigits } from '../utils/format';
import { ActiveTransferPanel } from './ActiveTransferPanel';
import { DeviceIcon, deviceKindLabel } from './DeviceIcon';

interface MobileSendHubProps {
  myCode: string;
  myDeviceName: string;
  myDeviceKind: DeviceKind;
  trustedDevices: Record<string, TrustedDevice>;
  connectedCode: string | null;
  connectedName: string | null;
  connectionState: ConnectionState;
  statusMessage: string;
  activeTransfer: ActiveTransferState | null;
  unreadOrMessageCount: number;
  onConnectTo: (code: string) => void;
  onDisconnect: () => void;
  onReconnect: () => void;
  onRegenerateCode: () => void;
  onCancelTransfer: () => void;
  onCopyCode: () => void;
  onSendFiles: (files: FileList | File[]) => void;
  onPasteAndSend: () => void;
  onOpenChat: () => void;
  onOpenSettings: () => void;
}

export function MobileSendHub({
  myCode,
  myDeviceName,
  myDeviceKind,
  trustedDevices,
  connectedCode,
  connectedName,
  connectionState,
  statusMessage,
  activeTransfer,
  unreadOrMessageCount,
  onConnectTo,
  onDisconnect,
  onReconnect,
  onRegenerateCode,
  onCancelTransfer,
  onCopyCode,
  onSendFiles,
  onPasteAndSend,
  onOpenChat,
  onOpenSettings,
}: MobileSendHubProps) {
  const [targetCode, setTargetCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isConnected = connectionState === 'connected' && Boolean(connectedCode);
  const devicesList = Object.values(trustedDevices).sort(
    (a, b) => b.lastConnectedAt - a.lastConnectedAt
  );

  const handleCopy = () => {
    onCopyCode();
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleManualConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetCode.length !== 6) return;
    onConnectTo(targetCode);
    setTargetCode('');
  };

  return (
    <div className="space-y-4">
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length) onSendFiles(picked);
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length) onSendFiles(picked);
        }}
      />

      {/* 1. Calm Device Identity Card (LocalSend style) */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-3 min-w-0 text-start"
          >
            <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/70 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <DeviceIcon kind={myDeviceKind} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {myDeviceName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {deviceKindLabel(myDeviceKind)} · {statusMessage}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B1422] border border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
          >
            <span
              dir="ltr"
              className="text-base font-bold font-mono-tabular tracking-[0.12em] text-teal-600 dark:text-teal-400"
            >
              {myCode.slice(0, 3)} {myCode.slice(3)}
            </span>
            {copiedCode ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Connected Peer Strip */}
        {isConnected && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                متصل الآن بـ {connectedName}
              </span>
            </div>
            <button
              type="button"
              onClick={onDisconnect}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
              <span>قطع</span>
            </button>
          </div>
        )}

        {/* Recovery Actions when iOS Safari / Signaling Errors Occur */}
        {!isConnected && connectionState === 'error' && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {statusMessage}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onReconnect}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إعادة المحاولة</span>
              </button>
              <button
                type="button"
                onClick={onRegenerateCode}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap"
              >
                رمز جديد
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Active Transfer Progress (when sending/receiving) */}
      {activeTransfer && (
        <ActiveTransferPanel transfer={activeTransfer} onCancel={onCancelTransfer} />
      )}

      {/* 3. LocalSend-Style Quick Selection Tiles */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            اختيار المحتوى للإرسال
          </h2>
          {!isConnected && (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              اتصل بجهاز أولاً
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={!isConnected}
            onClick={() => mediaInputRef.current?.click()}
            className="min-h-[80px] p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1422] hover:border-teal-500/50 disabled:opacity-40 flex flex-col items-center justify-center gap-2 transition-colors"
          >
            <ImagePlus className="w-5 h-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              صور وفيديو
            </span>
          </button>

          <button
            type="button"
            disabled={!isConnected}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[80px] p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1422] hover:border-teal-500/50 disabled:opacity-40 flex flex-col items-center justify-center gap-2 transition-colors"
          >
            <FileUp className="w-5 h-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              ملفات
            </span>
          </button>

          <button
            type="button"
            disabled={!isConnected}
            onClick={onPasteAndSend}
            className="min-h-[80px] p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1422] hover:border-teal-500/50 disabled:opacity-40 flex flex-col items-center justify-center gap-2 transition-colors"
          >
            <ClipboardPaste className="w-5 h-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              الحافظة
            </span>
          </button>
        </div>

        {/* Clean shortcut row to Chat & Shared Files */}
        <button
          type="button"
          onClick={onOpenChat}
          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0B1422] flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
        >
          <span className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>المحادثة والملفات المتبادلة</span>
          </span>
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 tabular-nums">
            {unreadOrMessageCount > 0 && <span>{unreadOrMessageCount}</span>}
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>
      </section>

      {/* 4. LocalSend-Style Nearby / Saved Devices & Pairing */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            الأجهزة المحفوظة والاتصال
          </h2>
          {devicesList.length > 0 && (
            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {devicesList.length}
            </span>
          )}
        </div>

        {devicesList.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {devicesList.map((device) => {
              const displayName = device.customName?.trim() || device.name;
              const isThisConnected = connectedCode === device.code;

              return (
                <button
                  key={device.code}
                  type="button"
                  onClick={() => (isThisConnected ? onDisconnect() : onConnectTo(device.code))}
                  className="w-full min-h-[56px] py-2.5 flex items-center justify-between gap-3 text-start hover:opacity-85 transition-opacity"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isThisConnected
                          ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-600 dark:text-teal-400'
                          : 'bg-slate-50 dark:bg-[#0B1422] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <DeviceIcon kind={device.deviceKind} className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {device.code}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                      isThisConnected
                        ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        : 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950'
                    }`}
                  >
                    {isThisConnected ? 'متصل · قطع' : 'اتصال'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handleManualConnect} className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={targetCode}
            onChange={(e) => setTargetCode(normalizeDigits(e.target.value).slice(0, 6))}
            placeholder="رمز جهاز جديد (6 أرقام)"
            aria-label="رمز الجهاز الآخر"
            dir="ltr"
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-sm text-center font-mono-tabular tracking-[0.18em] placeholder:tracking-normal placeholder:font-sans text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={targetCode.length !== 6 || connectionState === 'connecting'}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ربط</span>
          </button>
        </form>
      </section>
    </div>
  );
}
