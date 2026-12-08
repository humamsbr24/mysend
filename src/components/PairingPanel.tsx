import { useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Link2,
  Pencil,
  RefreshCw,
  Send,
  Trash2,
  Unplug,
  Wifi,
  X,
} from 'lucide-react';
import type { ConnectionState, DeviceKind, TrustedDevice } from '../types';
import { formatDateTime, normalizeDigits } from '../utils/format';
import { DeviceIcon, deviceKindLabel } from './DeviceIcon';

interface PairingPanelProps {
  myCode: string;
  myDeviceName: string;
  myDeviceKind: DeviceKind;
  onUpdateMyName: (name: string) => void;
  trustedDevices: Record<string, TrustedDevice>;
  connectedCode: string | null;
  connectionState: ConnectionState;
  statusMessage: string;
  onConnectTo: (code: string) => void;
  onDisconnect: () => void;
  onReconnect: () => void;
  onRegenerateCode: () => void;
  onRenameDevice: (code: string, customName: string) => void;
  onRemoveDevice: (code: string) => void;
  onCopyCode: () => void;
  onPasteAndSend: () => void;
  onSendClipboardText: (text: string) => boolean;
}

export function PairingPanel({
  myCode,
  myDeviceName,
  myDeviceKind,
  onUpdateMyName,
  trustedDevices,
  connectedCode,
  connectionState,
  statusMessage,
  onConnectTo,
  onDisconnect,
  onReconnect,
  onRegenerateCode,
  onRenameDevice,
  onRemoveDevice,
  onCopyCode,
  onPasteAndSend,
  onSendClipboardText,
}: PairingPanelProps) {
  const [targetCode, setTargetCode] = useState('');
  const [editingMyName, setEditingMyName] = useState(false);
  const [myNameDraft, setMyNameDraft] = useState(myDeviceName);
  const [editingDeviceCode, setEditingDeviceCode] = useState<string | null>(null);
  const [deviceNameDraft, setDeviceNameDraft] = useState('');
  const [clipInput, setClipInput] = useState('');

  const devicesList = Object.values(trustedDevices).sort(
    (a, b) => b.lastConnectedAt - a.lastConnectedAt
  );

  const isConnected = connectionState === 'connected' && Boolean(connectedCode);

  const handleManualConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCode.trim()) return;
    onConnectTo(targetCode);
  };

  const handleSaveMyName = () => {
    const trimmed = myNameDraft.trim();
    if (trimmed) {
      onUpdateMyName(trimmed);
    }
    setEditingMyName(false);
  };

  const handleQuickClipSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clipInput.trim()) return;
    if (onSendClipboardText(clipInput)) {
      setClipInput('');
    }
  };

  return (
    <div className="space-y-4">
      {/* This Device Identity & Pairing Code */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/70 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0">
              <DeviceIcon kind={myDeviceKind} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                هذا الجهاز · {deviceKindLabel(myDeviceKind)}
              </p>
              {editingMyName ? (
                <div className="flex items-center gap-1.5 mt-1">
                  <input
                    type="text"
                    value={myNameDraft}
                    onChange={(e) => setMyNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveMyName();
                      if (e.key === 'Escape') setEditingMyName(false);
                    }}
                    className="min-h-[36px] px-2.5 py-1 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-slate-900 dark:text-slate-100 w-36 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveMyName}
                    aria-label="حفظ اسم الجهاز"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-teal-600 text-white hover:bg-teal-700"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingMyName(false)}
                    aria-label="إلغاء"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {myDeviceName}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setMyNameDraft(myDeviceName);
                      setEditingMyName(true);
                    }}
                    title="تعديل اسم الجهاز"
                    aria-label="تعديل اسم الجهاز"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onCopyCode}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>نسخ الرمز</span>
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">رمز الاقتران المباشر</div>
            <div
              dir="ltr"
              className="mt-0.5 text-3xl sm:text-4xl font-bold tracking-[0.2em] text-teal-600 dark:text-teal-400 font-mono-tabular"
            >
              {myCode.slice(0, 3)} {myCode.slice(3)}
            </div>
          </div>
          <div className="text-end max-w-[170px]">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Wifi className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{statusMessage}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              نقل مباشر عبر الشبكة المحلية
            </p>
          </div>
        </div>

        {!isConnected && connectionState === 'error' && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onReconnect}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إعادة الاتصال</span>
            </button>
            <button
              type="button"
              onClick={onRegenerateCode}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              توليد رمز جديد
            </button>
          </div>
        )}
      </section>

      {/* Fast One-Tap Pairing & Saved Devices */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            الاتصال السريع والأجهزة المحفوظة
          </h3>
          {devicesList.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {devicesList.length} {devicesList.length === 1 ? 'جهاز' : 'أجهزة'}
            </span>
          )}
        </div>

        {/* Manual 6-digit pair form */}
        <form onSubmit={handleManualConnect} className="flex items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={targetCode}
            onChange={(e) => setTargetCode(normalizeDigits(e.target.value).slice(0, 6))}
            placeholder="أدخل رمز الجهاز (6 أرقام)"
            aria-label="رمز الجهاز الآخر"
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-slate-900 dark:text-slate-100 text-center font-mono-tabular tracking-[0.2em] text-sm placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-teal-500"
            dir="ltr"
          />
          <button
            type="submit"
            disabled={targetCode.length !== 6 || connectionState === 'connecting'}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
            <span>اتصال</span>
          </button>
        </form>

        {/* Saved Devices for 1-Tap Connect */}
        {devicesList.length > 0 ? (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {devicesList.map((device) => {
              const displayName = device.customName?.trim() || device.name;
              const isThisConnected = connectedCode === device.code;
              const isEditing = editingDeviceCode === device.code;

              return (
                <div key={device.code} className="py-3 first:pt-3 last:pb-0 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isThisConnected
                          ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-600 dark:text-teal-400'
                          : 'bg-slate-50 dark:bg-[#0B1422] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <DeviceIcon kind={device.deviceKind} className="w-4.5 h-4.5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={deviceNameDraft}
                            onChange={(e) => setDeviceNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onRenameDevice(device.code, deviceNameDraft);
                                setEditingDeviceCode(null);
                              }
                              if (e.key === 'Escape') setEditingDeviceCode(null);
                            }}
                            className="min-h-[34px] px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-slate-900 dark:text-slate-100 w-full max-w-[160px]"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onRenameDevice(device.code, deviceNameDraft);
                              setEditingDeviceCode(null);
                            }}
                            aria-label="حفظ التسمية"
                            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-teal-600 text-white"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {displayName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                            <span className="font-mono-tabular">{device.code}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{formatDateTime(device.lastConnectedAt)}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isEditing && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDeviceCode(device.code);
                            setDeviceNameDraft(displayName);
                          }}
                          title="تغيير الاسم"
                          aria-label={`تعديل اسم ${displayName}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveDevice(device.code)}
                          title="حذف الجهاز"
                          aria-label={`حذف ${displayName}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {isThisConnected ? (
                      <button
                        type="button"
                        onClick={onDisconnect}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap flex items-center gap-1"
                      >
                        <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>قطع</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onConnectTo(device.code)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        اتصال
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            افتح MySend على جهازك الآخر وأدخل رمزه أعلاه مرة واحدة؛ سيُحفظ هنا للاتصال بضغطة واحدة لاحقاً.
          </p>
        )}
      </section>

      {/* Quick Clipboard Sync Panel */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            مزامنة الحافظة السريعة
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">روابط ونصوص</span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          انسخ أي نص أو رابط في الآيفون أو الكمبيوتر وأرسله بضغطة واحدة للطرف الآخر.
        </p>

        <button
          type="button"
          disabled={!isConnected}
          onClick={onPasteAndSend}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 dark:hover:bg-teal-900/50 disabled:opacity-45 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
        >
          <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
          <span>لصق وإرسال محتوى الحافظة</span>
        </button>

        <form onSubmit={handleQuickClipSubmit} className="mt-2.5 flex items-center gap-2">
          <input
            type="text"
            value={clipInput}
            onChange={(e) => setClipInput(e.target.value)}
            placeholder="أو الصق رابطاً أو نصاً هنا…"
            disabled={!isConnected}
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!isConnected || !clipInput.trim()}
            aria-label="إرسال للحافظة"
            className="min-w-[44px] min-h-[42px] flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
