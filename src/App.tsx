import { useEffect, useMemo, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { ActiveTransferPanel } from './components/ActiveTransferPanel';
import { HistoryView } from './components/HistoryView';
import { MobileSendHub } from './components/MobileSendHub';
import { FilePreviewModal, IncomingOfferModal, ToastStack } from './components/Modals';
import { PairingPanel } from './components/PairingPanel';
import { SettingsView } from './components/SettingsView';
import { TopBar } from './components/TopBar';
import { TransferWorkspace } from './components/TransferWorkspace';
import { useMySend } from './hooks/useMySend';
import type { ActiveTab, TransferHistoryEntry } from './types';

export function App() {
  const ms = useMySend();
  const [activeTab, setActiveTab] = useState<ActiveTab>('transfer');
  const [previewEntry, setPreviewEntry] = useState<TransferHistoryEntry | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isConnected = ms.connectionState === 'connected' && Boolean(ms.connectedCode);
  const connectedName = ms.connectedCode ? ms.getDeviceDisplayName(ms.connectedCode) : null;

  const historyById = useMemo(() => {
    const map = new Map<string, TransferHistoryEntry>();
    for (const item of ms.history) {
      map.set(item.id, item);
    }
    return map;
  }, [ms.history]);

  const { sendFiles } = ms;

  // Global drag & drop support
  useEffect(() => {
    let dragCounter = 0;

    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      dragCounter += 1;
      setIsDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setIsDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDragging(false);
      if (e.dataTransfer?.files?.length) {
        setActiveTab('transfer');
        sendFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [sendFiles]);

  const handleCopyMyCode = () => {
    ms.copyText(ms.myCode, 'تم نسخ رمز الجهاز');
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F4F7FA] dark:bg-[#0B1422]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        connectionState={ms.connectionState}
        connectedName={connectedName}
        onDisconnect={ms.disconnectPeer}
        onJumpToDevices={() => setActiveTab('devices')}
        historyCount={ms.history.length}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8">
        {(activeTab === 'transfer' || activeTab === 'chat') && (
          <>
            {/* Mobile LocalSend-style Send Hub */}
            {activeTab === 'transfer' && (
              <div className="lg:hidden">
                <MobileSendHub
                  myCode={ms.myCode}
                  myDeviceName={ms.settings.deviceName}
                  myDeviceKind={ms.settings.deviceKind}
                  trustedDevices={ms.trustedDevices}
                  connectedCode={ms.connectedCode}
                  connectedName={connectedName}
                  connectionState={ms.connectionState}
                  statusMessage={ms.statusMessage}
                  activeTransfer={ms.activeTransfer}
                  unreadOrMessageCount={ms.messages.length}
                  onConnectTo={ms.connectTo}
                  onDisconnect={ms.disconnectPeer}
                  onReconnect={ms.reconnectServer}
                  onRegenerateCode={ms.regenerateCode}
                  onCancelTransfer={ms.cancelTransfer}
                  onCopyCode={handleCopyMyCode}
                  onSendFiles={ms.sendFiles}
                  onPasteAndSend={ms.pasteAndSendClipboard}
                  onOpenChat={() => setActiveTab('chat')}
                  onOpenSettings={() => setActiveTab('settings')}
                />
              </div>
            )}

            {/* Mobile Dedicated Chat & Shared Files Tab */}
            {activeTab === 'chat' && (
              <div className="lg:hidden space-y-4">
                {ms.activeTransfer && (
                  <ActiveTransferPanel
                    transfer={ms.activeTransfer}
                    onCancel={ms.cancelTransfer}
                  />
                )}
                <TransferWorkspace
                  compactHeader
                  isConnected={isConnected}
                  connectedName={connectedName}
                  messages={ms.messages}
                  historyById={historyById}
                  fileViewMode={ms.settings.fileViewMode}
                  onChangeViewMode={(mode) => ms.updateSettings({ fileViewMode: mode })}
                  onSendFiles={ms.sendFiles}
                  onSendMessage={(text, kind) => ms.sendText(text, kind)}
                  onPasteAndSend={ms.pasteAndSendClipboard}
                  onCopyText={ms.copyText}
                  onPreviewFile={(entry) => setPreviewEntry(entry)}
                  onSaveFile={ms.saveHistoryFile}
                  onResendFile={ms.resendHistoryFile}
                  onClearMessages={ms.clearMessages}
                  getBlobUrl={ms.getBlobUrl}
                  hasFileBlob={ms.hasFileBlob}
                  onJumpToDevices={() => setActiveTab('transfer')}
                />
              </div>
            )}

            {/* Desktop 2-Column Workspace */}
            <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
              <aside className="lg:col-span-4 lg:sticky lg:top-22">
                <PairingPanel
                  myCode={ms.myCode}
                  myDeviceName={ms.settings.deviceName}
                  myDeviceKind={ms.settings.deviceKind}
                  onUpdateMyName={(name) => ms.updateSettings({ deviceName: name })}
                  trustedDevices={ms.trustedDevices}
                  connectedCode={ms.connectedCode}
                  connectionState={ms.connectionState}
                  statusMessage={ms.statusMessage}
                  onConnectTo={ms.connectTo}
                  onDisconnect={ms.disconnectPeer}
                  onReconnect={ms.reconnectServer}
                  onRegenerateCode={ms.regenerateCode}
                  onRenameDevice={ms.renameTrustedDevice}
                  onRemoveDevice={ms.removeTrustedDevice}
                  onCopyCode={handleCopyMyCode}
                  onPasteAndSend={ms.pasteAndSendClipboard}
                  onSendClipboardText={(text) => ms.sendText(text, 'clipboard')}
                />
              </aside>

              <div className="lg:col-span-8 space-y-4">
                {ms.activeTransfer && (
                  <ActiveTransferPanel
                    transfer={ms.activeTransfer}
                    onCancel={ms.cancelTransfer}
                  />
                )}

                <TransferWorkspace
                  isConnected={isConnected}
                  connectedName={connectedName}
                  messages={ms.messages}
                  historyById={historyById}
                  fileViewMode={ms.settings.fileViewMode}
                  onChangeViewMode={(mode) => ms.updateSettings({ fileViewMode: mode })}
                  onSendFiles={ms.sendFiles}
                  onSendMessage={(text, kind) => ms.sendText(text, kind)}
                  onPasteAndSend={ms.pasteAndSendClipboard}
                  onCopyText={ms.copyText}
                  onPreviewFile={(entry) => setPreviewEntry(entry)}
                  onSaveFile={ms.saveHistoryFile}
                  onResendFile={ms.resendHistoryFile}
                  onClearMessages={ms.clearMessages}
                  getBlobUrl={ms.getBlobUrl}
                  hasFileBlob={ms.hasFileBlob}
                  onJumpToDevices={() => setActiveTab('devices')}
                />
              </div>
            </div>
          </>
        )}

        {activeTab === 'devices' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6">
              <PairingPanel
                myCode={ms.myCode}
                myDeviceName={ms.settings.deviceName}
                myDeviceKind={ms.settings.deviceKind}
                onUpdateMyName={(name) => ms.updateSettings({ deviceName: name })}
                trustedDevices={ms.trustedDevices}
                connectedCode={ms.connectedCode}
                connectionState={ms.connectionState}
                statusMessage={ms.statusMessage}
                onConnectTo={(code) => {
                  ms.connectTo(code);
                  setActiveTab('transfer');
                }}
                onDisconnect={ms.disconnectPeer}
                onReconnect={ms.reconnectServer}
                onRegenerateCode={ms.regenerateCode}
                onRenameDevice={ms.renameTrustedDevice}
                onRemoveDevice={ms.removeTrustedDevice}
                onCopyCode={handleCopyMyCode}
                onPasteAndSend={ms.pasteAndSendClipboard}
                onSendClipboardText={(text) => ms.sendText(text, 'clipboard')}
              />
            </div>

            <section className="lg:col-span-6 bg-white dark:bg-[#111D30] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                الاقتران السريع عبر شبكة Wi-Fi
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                بمجرد ربط الآيفون بالكمبيوتر مرة واحدة، يُحفظ كل جهاز في القائمة للاتصال بضغطة واحدة دون إعادة كتابة الرمز.
              </p>

              <ol className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-mono-tabular font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>افتح MySend على الكمبيوتر وعلى الآيفون (يمكن إضافته للشاشة الرئيسية في Safari).</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-mono-tabular font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>في المرة الأولى فقط، أدخل رمز الـ 6 أرقام للجهاز الآخر واضغط «اتصال».</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-mono-tabular font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>في المرات القادمة، اضغط على اسم الجهاز المحفوظ («iPhone الشخصي» أو «كمبيوتر المكتب») للاتصال الفوري وبدء إرسال الصور والملفات والحافظة.</span>
                </li>
              </ol>
            </section>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="max-w-5xl mx-auto">
            <HistoryView
              history={ms.history}
              isConnected={isConnected}
              onPreview={(entry) => setPreviewEntry(entry)}
              onSave={ms.saveHistoryFile}
              onResend={(entry) => {
                ms.resendHistoryFile(entry);
                setActiveTab('transfer');
              }}
              onClearHistory={ms.clearHistory}
              hasFileBlob={ms.hasFileBlob}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-4xl mx-auto">
            <SettingsView
              settings={ms.settings}
              onUpdateSettings={ms.updateSettings}
              trustedDevices={ms.trustedDevices}
              connectedCode={ms.connectedCode}
              onConnectTo={(code) => {
                ms.connectTo(code);
                setActiveTab('transfer');
              }}
              onRenameDevice={ms.renameTrustedDevice}
              onRemoveDevice={ms.removeTrustedDevice}
              onNotify={ms.notify}
            />
          </div>
        )}
      </main>

      {/* Drag & Drop Fullscreen Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white dark:bg-[#111D30] border-2 border-dashed border-teal-500 rounded-3xl px-8 py-10 text-center max-w-md w-full shadow-2xl">
            <UploadCloud className="w-10 h-10 text-teal-600 dark:text-teal-400 mx-auto mb-3" />
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
              أفلت الملفات هنا للإرسال الفوري
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isConnected
                ? `سيتم عرضها على ${connectedName} للموافقة والاستلام`
                : 'تأكد من الاتصال بجهاز أولاً'}
            </p>
          </div>
        </div>
      )}

      <IncomingOfferModal offer={ms.incomingOffer} onRespond={ms.respondToOffer} />

      <FilePreviewModal
        entry={previewEntry}
        blob={previewEntry ? ms.getBlob(previewEntry.id) : undefined}
        blobUrl={previewEntry ? ms.getBlobUrl(previewEntry.id) : undefined}
        isConnected={isConnected}
        onClose={() => setPreviewEntry(null)}
        onSave={ms.saveHistoryFile}
        onResend={(entry) => {
          ms.resendHistoryFile(entry);
          setActiveTab('transfer');
        }}
      />

      <ToastStack toasts={ms.toasts} onDismiss={ms.dismissToast} />
    </div>
  );
}

export default App;
