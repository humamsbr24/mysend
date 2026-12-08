import { useState } from 'react';
import {
  Bell,
  Check,
  Laptop,
  LayoutGrid,
  List,
  Monitor,
  Moon,
  Pencil,
  Smartphone,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { AppSettings, DeviceKind, FileViewMode, ThemeMode, TrustedDevice } from '../types';
import { DEVICE_NAME_PRESETS, formatDateTime } from '../utils/format';
import { playNotificationSound } from '../utils/sound';
import { DeviceIcon } from './DeviceIcon';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  trustedDevices: Record<string, TrustedDevice>;
  connectedCode: string | null;
  onConnectTo: (code: string) => void;
  onRenameDevice: (code: string, customName: string) => void;
  onRemoveDevice: (code: string) => void;
  onNotify: (title: string, opts?: { description?: string; tone?: 'info' | 'success' | 'warning' }) => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  trustedDevices,
  connectedCode,
  onConnectTo,
  onRenameDevice,
  onRemoveDevice,
  onNotify,
}: SettingsViewProps) {
  const [nameInput, setNameInput] = useState(settings.deviceName);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const devicesList = Object.values(trustedDevices).sort(
    (a, b) => b.lastConnectedAt - a.lastConnectedAt
  );

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onUpdateSettings({ deviceName: trimmed });
    onNotify('تم تحديث اسم الجهاز', { tone: 'success' });
  };

  const handleToggleBrowserNotifications = async () => {
    if (settings.browserNotifications) {
      onUpdateSettings({ browserNotifications: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      onNotify('إشعارات المتصفح غير مدعومة على هذا الجهاز', { tone: 'warning' });
      return;
    }
    if (Notification.permission === 'granted') {
      onUpdateSettings({ browserNotifications: true });
      onNotify('تم تفعيل إشعارات المتصفح', { tone: 'success' });
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        onUpdateSettings({ browserNotifications: true });
        onNotify('تم تفعيل إشعارات المتصفح', { tone: 'success' });
      } else {
        onNotify('لم يتم منح إذن الإشعارات', { tone: 'warning' });
      }
    } catch {
      onNotify('تعذّر طلب إذن الإشعارات', { tone: 'warning' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Appearance & File Display Mode */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          إعدادات التطبيق
        </h2>

        {/* Theme Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              المظهر (الوضع الليلي / النهاري)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              اختر المظهر يدوياً أو اتركه يتبع إعدادات الجهاز
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1422] self-start sm:self-auto">
            {[
              { id: 'auto' as ThemeMode, label: 'تلقائي', icon: Monitor },
              { id: 'light' as ThemeMode, label: 'نهاري', icon: Sun },
              { id: 'dark' as ThemeMode, label: 'ليلي', icon: Moon },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = settings.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: opt.id })}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-[#16243A] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* File Display Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              طريقة عرض الملفات المتبادلة
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              عرض تفاصيل الملفات في قائمة مرتبة أو شبكة صور مصغرة
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1422] self-start sm:self-auto">
            {[
              { id: 'list' as FileViewMode, label: 'قائمة مفصلة', icon: List },
              { id: 'grid' as FileViewMode, label: 'شبكة معاينة', icon: LayoutGrid },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = settings.fileViewMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ fileViewMode: opt.id })}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-[#16243A] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Device Identity & Naming */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            تسمية هذا الجهاز ونوعه
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            يظهر هذا الاسم عند الأجهزة الأخرى أثناء الاقتران وفي سجل النقل.
          </p>
        </div>

        <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="مثال: iPhone الشخصي أو كمبيوتر المكتب"
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={!nameInput.trim() || nameInput.trim() === settings.deviceName}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white dark:bg-teal-400 dark:hover:bg-teal-300 dark:text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
          >
            حفظ الاسم
          </button>
        </form>

        {/* Quick presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">اقتراحات سريعة:</span>
          {DEVICE_NAME_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setNameInput(preset);
                onUpdateSettings({ deviceName: preset });
                onNotify(`تم تعيين الاسم إلى "${preset}"`, { tone: 'success' });
              }}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Device Type */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">أيقونة الجهاز</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'iphone' as DeviceKind, label: 'iPhone', icon: Smartphone },
              { id: 'android' as DeviceKind, label: 'Android', icon: Smartphone },
              { id: 'laptop' as DeviceKind, label: 'لابتوب', icon: Laptop },
              { id: 'desktop' as DeviceKind, label: 'كمبيوتر مكتبي', icon: Monitor },
            ].map((kind) => {
              const Icon = kind.icon;
              const active = settings.deviceKind === kind.id;
              return (
                <button
                  key={kind.id}
                  type="button"
                  onClick={() => onUpdateSettings({ deviceKind: kind.id })}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'border-teal-600 dark:border-teal-400 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{kind.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Notifications & Sounds */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 divide-y divide-slate-100 dark:divide-slate-800">
        <div className="pb-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Volume2 className="w-5 h-5 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                أصوات تنبيهات النقل
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                تشغيل صوت خفيف عند وصول ملف، اكتمال النقل، أو رفض الاستلام
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => playNotificationSound('complete')}
              className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              تجربة
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                settings.soundEnabled
                  ? 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {settings.soundEnabled ? 'مفعّل' : 'متوقف'}
            </button>
          </div>
        </div>

        <div className="py-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                إشعارات النظام (عند العمل في الخلفية)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                إظهار تنبيه من المتصفح عند وصول ملف أثناء فتح تبويب آخر
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.browserNotifications}
            onClick={handleToggleBrowserNotifications}
            className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              settings.browserNotifications
                ? 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {settings.browserNotifications ? 'مفعّل' : 'متوقف'}
          </button>
        </div>

        <div className="pt-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              قبول تلقائي من الأجهزة المحفوظة
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              بدء استلام الملفات مباشرة دون نافذة تأكيد عند الإرسال من جهاز محفوظ
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.autoAcceptTrusted}
            onClick={() => onUpdateSettings({ autoAcceptTrusted: !settings.autoAcceptTrusted })}
            className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              settings.autoAcceptTrusted
                ? 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {settings.autoAcceptTrusted ? 'مفعّل' : 'يدوي'}
          </button>
        </div>
      </section>

      {/* Saved Devices Manager */}
      <section className="bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
          إدارة الأجهزة المحفوظة
        </h3>

        {devicesList.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            لم يتم حفظ أي جهاز بعد. بمجرد الاتصال بجهاز عبر رمزه سيظهر هنا للتسمية والإدارة.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {devicesList.map((device) => {
              const displayName = device.customName?.trim() || device.name;
              const isEditing = editingCode === device.code;
              const isConnected = connectedCode === device.code;

              return (
                <div key={device.code} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-[#0B1422] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                      <DeviceIcon kind={device.deviceKind} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onRenameDevice(device.code, editDraft);
                                setEditingCode(null);
                              }
                            }}
                            className="min-h-[36px] px-2.5 py-1 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1422] text-slate-900 dark:text-slate-100"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onRenameDevice(device.code, editDraft);
                              setEditingCode(null);
                            }}
                            aria-label="حفظ"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-teal-600 text-white"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {displayName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            <span className="font-mono-tabular">{device.code}</span> · آخر اتصال:{' '}
                            {formatDateTime(device.lastConnectedAt)}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isConnected && (
                      <button
                        type="button"
                        onClick={() => onConnectTo(device.code)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap"
                      >
                        اتصال
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCode(device.code);
                        setEditDraft(displayName);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveDevice(device.code)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
