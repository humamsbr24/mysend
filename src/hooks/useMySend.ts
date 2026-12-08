import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import type {
  ActiveTransferState,
  AppSettings,
  ChatMessage,
  ConnectionState,
  DeviceKind,
  IncomingOffer,
  ToastItem,
  TransferFileProgress,
  TransferHistoryEntry,
  TrustedDevice,
} from '../types';
import { categorizeFile, detectDefaultDevice, normalizeDigits } from '../utils/format';
import { playNotificationSound, type SoundKind } from '../utils/sound';

const PEER_PREFIX = 'mysend-v1-';
const CHUNK_SIZE = 15 * 1024;
const MAX_BUFFERED_BYTES = 256 * 1024;
const MAX_HISTORY = 150;
const MAX_MESSAGES = 200;

async function readFileSlice(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return await blob.arrayBuffer();
  }
  return await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsArrayBuffer(blob);
  });
}

interface WireHi {
  t: 'hi';
  name: string;
  deviceKind?: DeviceKind;
}

interface WireTxt {
  t: 'txt';
  id?: string;
  v: string;
  kind?: 'chat' | 'clipboard';
  ts?: number;
}

interface WireOffer {
  t: 'offer';
  id: string;
  files: Array<{ name: string; size: number; type: string }>;
}

interface WireReply {
  t: 'yes' | 'no';
  id: string;
}

interface WireChunk {
  t: 'c';
  d: ArrayBuffer | Uint8Array;
}

interface WireEof {
  t: 'eof';
}

interface WireCancel {
  t: 'cancel';
}

type WirePacket =
  | WireHi
  | WireTxt
  | WireOffer
  | WireReply
  | WireChunk
  | WireEof
  | WireCancel;

interface IncomingTransferRuntime {
  id: string;
  peerCode: string;
  peerName: string;
  files: Array<{ name: string; size: number; type: string }>;
  currentIndex: number;
  parts: ArrayBuffer[];
  currentFileGot: number;
  totalGot: number;
  totalBytes: number;
  startedAt: number;
  lastSampleTime: number;
  lastSampleBytes: number;
  smoothedSpeed: number;
  completedIds: string[];
}

function getOrCreateMyCode(): string {
  try {
    const existing = localStorage.getItem('ms_code');
    if (existing && /^\d{6}$/.test(existing)) return existing;
    const generated = String(100000 + Math.floor(Math.random() * 900000));
    localStorage.setItem('ms_code', generated);
    return generated;
  } catch {
    return String(100000 + Math.floor(Math.random() * 900000));
  }
}

function inferDeviceKindFromName(name: string): DeviceKind {
  const low = name.toLowerCase();
  if (low.includes('iphone') || low.includes('ipad')) return 'iphone';
  if (low.includes('android')) return 'android';
  if (low.includes('لابتوب') || low.includes('laptop') || low.includes('macbook')) return 'laptop';
  return 'desktop';
}

function loadTrustedDevices(): Record<string, TrustedDevice> {
  try {
    const v2 = localStorage.getItem('ms_trust_v2');
    if (v2) {
      const parsed = JSON.parse(v2) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, TrustedDevice>;
      }
    }
    const v1 = localStorage.getItem('ms_trust');
    if (v1) {
      const parsed = JSON.parse(v1) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const migrated: Record<string, TrustedDevice> = {};
        for (const [code, val] of Object.entries(parsed as Record<string, { name?: string }>)) {
          const name = val?.name || 'جهاز محفوظ';
          migrated[code] = {
            code,
            name,
            deviceKind: inferDeviceKindFromName(name),
            lastConnectedAt: Date.now(),
          };
        }
        localStorage.setItem('ms_trust_v2', JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // ignore
  }
  return {};
}

function loadSettings(): AppSettings {
  const defaults = detectDefaultDevice();
  const base: AppSettings = {
    theme: 'auto',
    deviceName: defaults.name,
    deviceKind: defaults.kind,
    soundEnabled: true,
    browserNotifications: false,
    fileViewMode: 'list',
    autoAcceptTrusted: false,
  };
  try {
    const raw = localStorage.getItem('ms_settings_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...base, ...(parsed as Partial<AppSettings>) };
      }
    }
  } catch {
    // ignore
  }
  return base;
}

function loadHistory(): TransferHistoryEntry[] {
  try {
    const raw = localStorage.getItem('ms_history_v2');
    if (raw) {
      const items = JSON.parse(raw) as unknown;
      if (Array.isArray(items)) {
        return (items as TransferHistoryEntry[]).map((item) => ({ ...item, canResend: false }));
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem('ms_messages_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed as ChatMessage[];
    }
  } catch {
    // ignore
  }
  return [];
}

function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useMySend() {
  const [myCode, setMyCode] = useState<string>(() => getOrCreateMyCode());
  const [peerNonce, setPeerNonce] = useState<number>(0);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [trustedDevices, setTrustedDevices] = useState<Record<string, TrustedDevice>>(() =>
    loadTrustedDevices()
  );
  const [history, setHistory] = useState<TransferHistoryEntry[]>(() => loadHistory());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages());

  const [connectionState, setConnectionState] = useState<ConnectionState>('initializing');
  const [statusMessage, setStatusMessage] = useState<string>('جارٍ الاتصال بخادم التعارف…');
  const [connectedCode, setConnectedCode] = useState<string | null>(null);
  const [activeTransfer, setActiveTransfer] = useState<ActiveTransferState | null>(null);
  const [incomingOffer, setIncomingOffer] = useState<IncomingOffer | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const pendingConnRef = useRef<DataConnection | null>(null);
  const pendingConnectCodeRef = useRef<string | null>(null);
  const connectTimeoutRef = useRef<number | null>(null);
  const unavailableRetriesRef = useRef<number>(0);
  const settingsRef = useRef(settings);
  const trustedRef = useRef(trustedDevices);
  const incomingRef = useRef<IncomingTransferRuntime | null>(null);
  const pendingRepliesRef = useRef<Record<string, (accepted: boolean) => void>>({});
  const cancelSendRef = useRef<boolean>(false);
  const blobMapRef = useRef<Map<string, Blob>>(new Map());
  const blobUrlMapRef = useRef<Map<string, string>>(new Map());
  const [, setBlobTick] = useState(0);

  settingsRef.current = settings;
  trustedRef.current = trustedDevices;

  // Persist settings and apply theme class
  useEffect(() => {
    try {
      localStorage.setItem('ms_settings_v2', JSON.stringify(settings));
    } catch {
      // ignore
    }

    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = settings.theme === 'dark' || (settings.theme === 'auto' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#0B1422' : '#F4F7FA');
      }
    };

    applyTheme();
    if (settings.theme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', applyTheme);
        return () => mq.removeEventListener('change', applyTheme);
      }
      if (typeof mq.addListener === 'function') {
        mq.addListener(applyTheme);
        return () => mq.removeListener(applyTheme);
      }
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem('ms_trust_v2', JSON.stringify(trustedDevices));
    } catch {
      // ignore
    }
  }, [trustedDevices]);

  useEffect(() => {
    try {
      const serializable = history.slice(0, MAX_HISTORY).map(({ canResend: _c, ...rest }) => rest);
      localStorage.setItem('ms_history_v2', JSON.stringify(serializable));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem('ms_messages_v2', JSON.stringify(messages.slice(-MAX_MESSAGES)));
    } catch {
      // ignore
    }
  }, [messages]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    const urls = blobUrlMapRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (
      title: string,
      options?: {
        description?: string;
        tone?: ToastItem['tone'];
        sound?: SoundKind;
        browser?: boolean;
      }
    ) => {
      const id = makeId('toast');
      const tone = options?.tone || 'info';
      setToasts((prev) => [...prev.slice(-3), { id, title, description: options?.description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);

      if (options?.sound && settingsRef.current.soundEnabled) {
        playNotificationSound(options.sound);
      }

      if (
        options?.browser &&
        settingsRef.current.browserNotifications &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        document.visibilityState !== 'visible'
      ) {
        try {
          new Notification(title, {
            body: options.description,
            icon: './icon-192.png',
          });
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const getDeviceDisplayName = useCallback(
    (code: string) => {
      const d = trustedRef.current[code];
      if (!d) return `جهاز (${code})`;
      return d.customName?.trim() || d.name || `جهاز (${code})`;
    },
    []
  );

  const registerBlob = useCallback((historyId: string, blob: Blob) => {
    blobMapRef.current.set(historyId, blob);
    setBlobTick((t) => t + 1);
  }, []);

  const getBlob = useCallback((historyId: string): Blob | undefined => {
    return blobMapRef.current.get(historyId);
  }, []);

  const getBlobUrl = useCallback((historyId: string): string | undefined => {
    const existing = blobUrlMapRef.current.get(historyId);
    if (existing) return existing;
    const blob = blobMapRef.current.get(historyId);
    if (!blob) return undefined;
    const url = URL.createObjectURL(blob);
    blobUrlMapRef.current.set(historyId, url);
    return url;
  }, []);

  const appendHistory = useCallback((entries: TransferHistoryEntry[]) => {
    setHistory((prev) => [...entries, ...prev].slice(0, MAX_HISTORY));
  }, []);

  const appendMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => [...prev.slice(-(MAX_MESSAGES - 1)), msg]);
  }, []);

  const startReceiving = useCallback(
    (offer: IncomingOffer, conn: DataConnection) => {
      const totalBytes = offer.files.reduce((sum, f) => sum + f.size, 0) || 1;
      const now = Date.now();
      incomingRef.current = {
        id: offer.id,
        peerCode: offer.peerCode,
        peerName: offer.peerName,
        files: offer.files,
        currentIndex: 0,
        parts: [],
        currentFileGot: 0,
        totalGot: 0,
        totalBytes,
        startedAt: now,
        lastSampleTime: now,
        lastSampleBytes: 0,
        smoothedSpeed: 0,
        completedIds: [],
      };

      setActiveTransfer({
        id: offer.id,
        direction: 'receive',
        peerCode: offer.peerCode,
        peerName: offer.peerName,
        files: offer.files.map((f, idx) => ({
          index: idx,
          name: f.name,
          size: f.size,
          type: f.type,
          transferred: 0,
          status: idx === 0 ? 'active' : 'pending',
        })),
        currentFileIndex: 0,
        totalBytes,
        transferredBytes: 0,
        speedBytesPerSec: 0,
        etaSeconds: null,
        startedAt: now,
      });

      conn.send({ t: 'yes', id: offer.id } satisfies WireReply);
    },
    []
  );

  const handlePacket = useCallback(
    (conn: DataConnection, raw: unknown) => {
      const data = raw as WirePacket;
      if (!data || typeof data !== 'object' || !('t' in data)) return;
      const code = conn.peer.startsWith(PEER_PREFIX) ? conn.peer.slice(PEER_PREFIX.length) : conn.peer;

      switch (data.t) {
        case 'hi': {
          const incomingName = data.name?.trim() || 'جهاز';
          const kind = data.deviceKind || inferDeviceKindFromName(incomingName);
          setTrustedDevices((prev) => {
            const existing = prev[code];
            return {
              ...prev,
              [code]: {
                code,
                name: incomingName,
                customName: existing?.customName,
                deviceKind: kind,
                lastConnectedAt: Date.now(),
              },
            };
          });
          setStatusMessage(`متصل بـ ${trustedRef.current[code]?.customName || incomingName}`);
          break;
        }

        case 'txt': {
          const peerName = getDeviceDisplayName(code);
          const kind = data.kind || 'chat';
          appendMessage({
            id: data.id || makeId('msg'),
            direction: 'received',
            kind,
            text: data.v,
            timestamp: data.ts || Date.now(),
            peerCode: code,
            peerName,
          });
          notify(kind === 'clipboard' ? `نص حافظة من ${peerName}` : `رسالة من ${peerName}`, {
            description: data.v.length > 70 ? `${data.v.slice(0, 70)}…` : data.v,
            tone: 'info',
            sound: 'receive',
            browser: true,
          });
          break;
        }

        case 'offer': {
          const peerName = getDeviceDisplayName(code);
          const offer: IncomingOffer = {
            id: data.id,
            peerCode: code,
            peerName,
            files: data.files,
            receivedAt: Date.now(),
          };
          if (settingsRef.current.autoAcceptTrusted && trustedRef.current[code]) {
            startReceiving(offer, conn);
            notify(`جارٍ استلام ${offer.files.length} ملف من ${peerName}`, {
              tone: 'info',
              sound: 'receive',
              browser: true,
            });
          } else {
            setIncomingOffer(offer);
            notify(`طلب إرسال من ${peerName}`, {
              description: `${offer.files.length} ملف بانتظار موافقتك`,
              tone: 'info',
              sound: 'receive',
              browser: true,
            });
          }
          break;
        }

        case 'yes':
        case 'no': {
          const resolver = pendingRepliesRef.current[data.id];
          if (resolver) {
            resolver(data.t === 'yes');
            delete pendingRepliesRef.current[data.id];
          }
          break;
        }

        case 'c': {
          const inc = incomingRef.current;
          if (!inc) return;
          const chunk = data.d;
          const buf =
            chunk instanceof ArrayBuffer
              ? chunk
              : chunk instanceof Uint8Array
                ? chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength)
                : null;
          if (!buf) return;

          inc.parts.push(buf as ArrayBuffer);
          inc.currentFileGot += buf.byteLength;
          inc.totalGot += buf.byteLength;

          const now = Date.now();
          const dt = (now - inc.lastSampleTime) / 1000;
          if (dt >= 0.25) {
            const inst = (inc.totalGot - inc.lastSampleBytes) / dt;
            inc.smoothedSpeed = inc.smoothedSpeed > 0 ? inc.smoothedSpeed * 0.6 + inst * 0.4 : inst;
            inc.lastSampleTime = now;
            inc.lastSampleBytes = inc.totalGot;
          }

          const remaining = Math.max(0, inc.totalBytes - inc.totalGot);
          const eta = inc.smoothedSpeed > 100 ? remaining / inc.smoothedSpeed : null;
          const curIdx = inc.currentIndex;

          setActiveTransfer((prev) => {
            if (!prev || prev.id !== inc.id) return prev;
            const nextFiles = prev.files.map((f, idx) =>
              idx === curIdx
                ? { ...f, transferred: Math.min(f.size, inc.currentFileGot), status: 'active' as const }
                : f
            );
            return {
              ...prev,
              files: nextFiles,
              currentFileIndex: curIdx,
              transferredBytes: Math.min(inc.totalBytes, inc.totalGot),
              speedBytesPerSec: inc.smoothedSpeed,
              etaSeconds: eta,
            };
          });
          break;
        }

        case 'eof': {
          const inc = incomingRef.current;
          if (!inc) return;
          const fileMeta = inc.files[inc.currentIndex];
          if (!fileMeta) return;

          const blob = new Blob(inc.parts, {
            type: fileMeta.type || 'application/octet-stream',
          });
          const historyId = makeId('hist');
          registerBlob(historyId, blob);

          const { category } = categorizeFile(fileMeta.name, fileMeta.type);
          const entry: TransferHistoryEntry = {
            id: historyId,
            direction: 'received',
            fileName: fileMeta.name,
            fileSize: blob.size || fileMeta.size,
            fileType: fileMeta.type || 'application/octet-stream',
            category,
            timestamp: Date.now(),
            status: 'success',
            peerCode: inc.peerCode,
            peerName: inc.peerName,
            canResend: true,
          };

          appendHistory([entry]);
          inc.completedIds.push(historyId);
          inc.parts = [];
          inc.currentFileGot = 0;
          const finishedIdx = inc.currentIndex;
          inc.currentIndex += 1;

          if (inc.currentIndex >= inc.files.length) {
            appendMessage({
              id: makeId('msg'),
              direction: 'received',
              kind: 'file',
              historyIds: [...inc.completedIds],
              timestamp: Date.now(),
              peerCode: inc.peerCode,
              peerName: inc.peerName,
            });
            notify(`تم استلام ${inc.files.length} ملف بنجاح`, {
              description: `من ${inc.peerName}`,
              tone: 'success',
              sound: 'complete',
              browser: true,
            });
            incomingRef.current = null;
            setActiveTransfer(null);
          } else {
            const nextIdx = inc.currentIndex;
            setActiveTransfer((prev) => {
              if (!prev || prev.id !== inc.id) return prev;
              const nextFiles = prev.files.map((f, idx) => {
                if (idx === finishedIdx) return { ...f, transferred: f.size, status: 'done' as const };
                if (idx === nextIdx) return { ...f, status: 'active' as const };
                return f;
              });
              return { ...prev, files: nextFiles, currentFileIndex: nextIdx };
            });
          }
          break;
        }

        case 'cancel': {
          const inc = incomingRef.current;
          if (inc) {
            const cancelledEntries: TransferHistoryEntry[] = inc.files
              .slice(inc.currentIndex)
              .map((f) => ({
                id: makeId('hist'),
                direction: 'received',
                fileName: f.name,
                fileSize: f.size,
                fileType: f.type,
                category: categorizeFile(f.name, f.type).category,
                timestamp: Date.now(),
                status: 'cancelled',
                peerCode: inc.peerCode,
                peerName: inc.peerName,
                canResend: false,
              }));
            if (cancelledEntries.length) appendHistory(cancelledEntries);
            if (inc.completedIds.length) {
              appendMessage({
                id: makeId('msg'),
                direction: 'received',
                kind: 'file',
                historyIds: [...inc.completedIds],
                timestamp: Date.now(),
                peerCode: inc.peerCode,
                peerName: inc.peerName,
              });
            }
            incomingRef.current = null;
            setActiveTransfer(null);
            notify('ألغى المرسل عملية النقل', { tone: 'warning', sound: 'reject' });
          }
          setIncomingOffer((prev) => (prev && prev.peerCode === code ? null : prev));
          break;
        }
      }
    },
    [appendHistory, appendMessage, getDeviceDisplayName, notify, registerBlob, startReceiving]
  );

  const clearConnectTimeout = useCallback(() => {
    if (connectTimeoutRef.current !== null) {
      window.clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
  }, []);

  const setupConnection = useCallback(
    (conn: DataConnection) => {
      const code = conn.peer.startsWith(PEER_PREFIX) ? conn.peer.slice(PEER_PREFIX.length) : conn.peer;

      const handleFailOrClose = (reasonMsg: string) => {
        if (pendingConnRef.current === conn) {
          pendingConnRef.current = null;
          clearConnectTimeout();
        }
        if (connRef.current === conn) {
          connRef.current = null;
          setConnectedCode(null);
          setConnectionState(peerRef.current?.open ? 'ready' : 'reconnecting');
          setStatusMessage('انقطع الاتصال · جاهز لإعادة الربط');
          if (incomingRef.current) {
            incomingRef.current = null;
            setActiveTransfer(null);
          }
          cancelSendRef.current = true;
          Object.values(pendingRepliesRef.current).forEach((fn) => fn(false));
          pendingRepliesRef.current = {};
          notify('انقطع الاتصال بالجهاز الآخر', { tone: 'warning' });
        } else if (!connRef.current) {
          setConnectionState(peerRef.current?.open ? 'ready' : 'error');
          setStatusMessage(reasonMsg);
        }
      };

      conn.on('open', () => {
        clearConnectTimeout();
        if (pendingConnRef.current === conn) {
          pendingConnRef.current = null;
        }
        if (connRef.current && connRef.current !== conn) {
          try {
            connRef.current.close();
          } catch {
            // ignore
          }
        }
        connRef.current = conn;
        setConnectedCode(code);
        setConnectionState('connected');
        const displayName = getDeviceDisplayName(code);
        setStatusMessage(`متصل بـ ${displayName}`);

        try {
          conn.send({
            t: 'hi',
            name: settingsRef.current.deviceName,
            deviceKind: settingsRef.current.deviceKind,
          } satisfies WireHi);
        } catch {
          // ignore
        }

        notify(`تم الاتصال بـ ${displayName}`, {
          tone: 'success',
          sound: 'connect',
        });
      });

      conn.on('data', (d) => handlePacket(conn, d));

      conn.on('close', () => {
        handleFailOrClose('انقطع الاتصال · جاهز لإعادة الربط');
      });

      conn.on('error', () => {
        handleFailOrClose('تعذّر إتمام الاتصال بالجهاز');
      });

      conn.on('iceStateChanged', (state: RTCIceConnectionState) => {
        if (state === 'failed' || state === 'closed') {
          if (!conn.open) {
            try {
              conn.close();
            } catch {
              // ignore
            }
            handleFailOrClose('تعذّر الربط المباشر · تأكد أن الجهازين متصلان بالإنترنت');
          }
        }
      });
    },
    [clearConnectTimeout, getDeviceDisplayName, handlePacket, notify]
  );

  const dialPeer = useCallback(
    (peer: Peer, code: string) => {
      clearConnectTimeout();
      if (pendingConnRef.current) {
        try {
          pendingConnRef.current.close();
        } catch {
          // ignore
        }
        pendingConnRef.current = null;
      }

      setConnectionState('connecting');
      setStatusMessage(`جارٍ الاتصال بـ ${getDeviceDisplayName(code)}…`);

      const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      if (!conn) {
        pendingConnectCodeRef.current = code;
        setConnectionState('reconnecting');
        setStatusMessage('إعادة ربط الخادم ثم الاتصال بالجهاز…');
        return;
      }
      pendingConnRef.current = conn;
      setupConnection(conn);

      connectTimeoutRef.current = window.setTimeout(() => {
        if (pendingConnRef.current === conn && !conn.open) {
          pendingConnRef.current = null;
          try {
            conn.close();
          } catch {
            // ignore
          }
          if (!connRef.current) {
            setConnectionState(peerRef.current?.open ? 'ready' : 'error');
            setStatusMessage('انتهت مهلة الاتصال · تأكد من فتح MySend على الجهاز الآخر');
            notify('انتهت مهلة الاتصال', {
              description: 'تأكد من فتح الصفحة على الجهاز الآخر وبقاء الشاشة مضاءة ثم أعد المحاولة.',
              tone: 'warning',
            });
          }
        }
      }, 15000);
    },
    [clearConnectTimeout, getDeviceDisplayName, notify, setupConnection]
  );

  // Initialize PeerJS safely with StrictMode debounce and iOS Safari / mobile resilience
  useEffect(() => {
    let disposed = false;
    let isStarting = true;
    let hasFatalError = false;
    let socketRetries = 0;
    let initTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let unavailableTimer: number | null = null;
    let peer: Peer | null = null;

    setConnectionState(connRef.current?.open ? 'connected' : 'initializing');
    if (!connRef.current?.open) {
      setStatusMessage('جارٍ الاتصال بخادم التعارف…');
    }

    const wakeUpSignaling = () => {
      if (disposed || isStarting) return;
      const current = peerRef.current;
      if (!current || current.destroyed) {
        setPeerNonce((n) => n + 1);
        return;
      }
      if (current.disconnected && !hasFatalError) {
        try {
          current.reconnect();
        } catch {
          setPeerNonce((n) => n + 1);
        }
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        wakeUpSignaling();
      }
    };

    const onPageHide = (e: PageTransitionEvent) => {
      if (e.persisted) return;
      try {
        connRef.current?.close();
      } catch {
        // ignore
      }
      try {
        peer?.destroy();
      } catch {
        // ignore
      }
    };

    const onBeforeUnload = () => {
      try {
        connRef.current?.close();
      } catch {
        // ignore
      }
      try {
        peer?.destroy();
      } catch {
        // ignore
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', wakeUpSignaling);
    window.addEventListener('focus', wakeUpSignaling);
    window.addEventListener('online', wakeUpSignaling);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);

    initTimer = window.setTimeout(() => {
      isStarting = false;
      if (disposed) return;
      try {
        peer = new Peer(`${PEER_PREFIX}${myCode}`, {
          config: {
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
              { urls: 'stun:stun2.l.google.com:19302' },
              { urls: 'stun:stun.cloudflare.com:3478' },
            ],
            iceCandidatePoolSize: 4,
          },
        });
      } catch {
        hasFatalError = true;
        setConnectionState('error');
        setStatusMessage('تعذّر تهيئة اتصال WebRTC في هذا المتصفح');
        return;
      }
      peerRef.current = peer;

      peer.on('open', () => {
        if (disposed || !peer) return;
        hasFatalError = false;
        socketRetries = 0;
        unavailableRetriesRef.current = 0;
        clearConnectTimeout();
        if (connRef.current?.open) {
          setConnectionState('connected');
        } else {
          setConnectionState('ready');
          setStatusMessage('جاهز للاتصال');
          const queuedCode = pendingConnectCodeRef.current;
          if (queuedCode) {
            pendingConnectCodeRef.current = null;
            dialPeer(peer, queuedCode);
          }
        }
      });

      peer.on('connection', (conn) => setupConnection(conn));

      peer.on('disconnected', () => {
        if (disposed || !peer || hasFatalError) return;
        // Preserve active P2P transfer state on iPhone when Safari briefly suspends signaling WebSocket
        if (!connRef.current?.open) {
          setConnectionState('reconnecting');
          setStatusMessage('إعادة الاتصال بخادم التعارف…');
        }
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(() => {
          if (!disposed && !hasFatalError && peer && peer.disconnected && !peer.destroyed) {
            try {
              peer.reconnect();
            } catch {
              // ignore
            }
          }
        }, 1200);
      });

      peer.on('error', (err) => {
        if (disposed) return;
        const type = (err as { type?: string })?.type;
        if (type === 'peer-unavailable') {
          clearConnectTimeout();
          if (pendingConnRef.current) {
            try {
              pendingConnRef.current.close();
            } catch {
              // ignore
            }
            pendingConnRef.current = null;
          }
          setConnectionState(connRef.current?.open ? 'connected' : 'ready');
          setStatusMessage('الجهاز الآخر غير متاح حالياً');
          notify('الجهاز غير متاح', {
            description: 'تأكد من فتح MySend على الجهاز الآخر ثم اضغط اتصال.',
            tone: 'warning',
          });
        } else if (type === 'unavailable-id') {
          // On iOS Safari reloads, the signaling server may hold the old session briefly
          if (unavailableRetriesRef.current < 2) {
            unavailableRetriesRef.current += 1;
            hasFatalError = false;
            setConnectionState('reconnecting');
            setStatusMessage('جارٍ تحرير رمز الجهاز وإعادة الربط…');
            if (unavailableTimer !== null) window.clearTimeout(unavailableTimer);
            unavailableTimer = window.setTimeout(() => {
              if (!disposed) {
                setPeerNonce((n) => n + 1);
              }
            }, 2200);
          } else {
            hasFatalError = true;
            pendingConnectCodeRef.current = null;
            clearConnectTimeout();
            setConnectionState('error');
            setStatusMessage('الرمز مستخدم حالياً · اضغط «رمز جديد» أو «إعادة المحاولة»');
          }
        } else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
          if (socketRetries < 2) {
            socketRetries += 1;
            if (!connRef.current?.open) {
              setConnectionState('reconnecting');
              setStatusMessage('إعادة الاتصال بخادم التعارف…');
            }
          } else {
            hasFatalError = true;
            pendingConnectCodeRef.current = null;
            clearConnectTimeout();
            if (!connRef.current?.open) {
              setConnectionState('error');
              setStatusMessage('تعذّر الاتصال بخادم التعارف (تحقق من الإنترنت)');
            }
          }
        } else {
          setConnectionState(connRef.current?.open ? 'connected' : 'ready');
          setStatusMessage(`حدث خطأ في الاتصال (${type || 'غير معروف'})`);
        }
      });
    }, 50);

    return () => {
      disposed = true;
      if (initTimer !== null) window.clearTimeout(initTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (unavailableTimer !== null) window.clearTimeout(unavailableTimer);
      clearConnectTimeout();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', wakeUpSignaling);
      window.removeEventListener('focus', wakeUpSignaling);
      window.removeEventListener('online', wakeUpSignaling);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
      try {
        pendingConnRef.current?.close();
      } catch {
        // ignore
      }
      try {
        connRef.current?.close();
      } catch {
        // ignore
      }
      try {
        peer?.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
      connRef.current = null;
      pendingConnRef.current = null;
    };
  }, [clearConnectTimeout, dialPeer, myCode, notify, peerNonce, setupConnection]);

  const reconnectServer = useCallback(() => {
    unavailableRetriesRef.current = 0;
    const peer = peerRef.current;
    if (peer && !peer.destroyed && peer.disconnected) {
      setConnectionState('reconnecting');
      setStatusMessage('جارٍ إعادة الاتصال بخادم التعارف…');
      try {
        peer.reconnect();
        return;
      } catch {
        // fall through to full re-init
      }
    }
    setPeerNonce((n) => n + 1);
  }, []);

  const regenerateCode = useCallback(() => {
    unavailableRetriesRef.current = 0;
    const nextCode = String(100000 + Math.floor(Math.random() * 900000));
    try {
      localStorage.setItem('ms_code', nextCode);
    } catch {
      // ignore
    }
    setMyCode(nextCode);
    notify('تم إنشاء رمز جهاز جديد', { tone: 'info' });
  }, [notify]);

  const connectTo = useCallback(
    (rawCode: string) => {
      const code = normalizeDigits(rawCode);
      if (code.length !== 6) {
        notify('أدخل رمزاً من 6 أرقام', { tone: 'warning' });
        return;
      }
      if (code === myCode) {
        notify('لا يمكن الاتصال برمز نفس الجهاز', { tone: 'warning' });
        return;
      }

      const scheduleSignalingTimeout = () => {
        clearConnectTimeout();
        connectTimeoutRef.current = window.setTimeout(() => {
          if (pendingConnectCodeRef.current === code && !connRef.current) {
            pendingConnectCodeRef.current = null;
            setConnectionState('error');
            setStatusMessage('تعذّر الوصول إلى خادم التعارف · تحقق من الإنترنت وأعد المحاولة');
            notify('انتهت مهلة الربط بالخادم', { tone: 'warning' });
          }
        }, 12000);
      };

      const peer = peerRef.current;
      if (!peer || peer.destroyed) {
        pendingConnectCodeRef.current = code;
        setConnectionState('connecting');
        setStatusMessage('جارٍ تجهيز الاتصال بالخادم…');
        scheduleSignalingTimeout();
        setPeerNonce((n) => n + 1);
        return;
      }
      if (peer.disconnected || !peer.open) {
        pendingConnectCodeRef.current = code;
        setConnectionState('connecting');
        setStatusMessage('إعادة ربط الخادم ثم الاتصال بالجهاز…');
        scheduleSignalingTimeout();
        if (peer.disconnected) {
          try {
            peer.reconnect();
          } catch {
            setPeerNonce((n) => n + 1);
          }
        }
        return;
      }
      dialPeer(peer, code);
    },
    [clearConnectTimeout, dialPeer, myCode, notify]
  );

  const disconnectPeer = useCallback(() => {
    if (connRef.current) {
      try {
        connRef.current.close();
      } catch {
        // ignore
      }
      connRef.current = null;
    }
    setConnectedCode(null);
    setConnectionState('ready');
    setStatusMessage('جاهز للاتصال');
  }, []);

  const respondToOffer = useCallback(
    (accepted: boolean) => {
      const offer = incomingOffer;
      if (!offer) return;
      setIncomingOffer(null);
      const conn = connRef.current;
      if (!conn) return;

      if (accepted) {
        startReceiving(offer, conn);
      } else {
        conn.send({ t: 'no', id: offer.id } satisfies WireReply);
        const rejectedEntries: TransferHistoryEntry[] = offer.files.map((f) => ({
          id: makeId('hist'),
          direction: 'received',
          fileName: f.name,
          fileSize: f.size,
          fileType: f.type,
          category: categorizeFile(f.name, f.type).category,
          timestamp: Date.now(),
          status: 'rejected',
          peerCode: offer.peerCode,
          peerName: offer.peerName,
          canResend: false,
        }));
        appendHistory(rejectedEntries);
        notify('تم رفض استلام الملفات', { tone: 'info' });
      }
    },
    [appendHistory, incomingOffer, notify, startReceiving]
  );

  const sendFiles = useCallback(
    async (inputFiles: FileList | File[]) => {
      const files = Array.from(inputFiles);
      if (!files.length) return;
      const conn = connRef.current;
      const code = connectedCode;
      if (!conn || !conn.open || !code) {
        notify('اتصل بجهاز أولاً قبل الإرسال', { tone: 'warning' });
        return;
      }

      const transferId = makeId('tx');
      const peerName = getDeviceDisplayName(code);
      const totalBytes = files.reduce((sum, f) => sum + f.size, 0) || 1;
      const now = Date.now();

      const initialFiles: TransferFileProgress[] = files.map((f, idx) => ({
        index: idx,
        name: f.name,
        size: f.size,
        type: f.type || 'application/octet-stream',
        transferred: 0,
        status: 'pending',
      }));

      setActiveTransfer({
        id: transferId,
        direction: 'send',
        peerCode: code,
        peerName,
        files: initialFiles,
        currentFileIndex: 0,
        totalBytes,
        transferredBytes: 0,
        speedBytesPerSec: 0,
        etaSeconds: null,
        startedAt: now,
        waitingApproval: true,
      });

      try {
        conn.send({
          t: 'offer',
          id: transferId,
          files: files.map((f) => ({
            name: f.name,
            size: f.size,
            type: f.type || 'application/octet-stream',
          })),
        } satisfies WireOffer);
      } catch {
        setActiveTransfer(null);
        notify('تعذّر بدء الإرسال · تأكد من بقاء الاتصال مفتوحاً', { tone: 'error' });
        return;
      }

      const accepted = await new Promise<boolean>((resolve) => {
        pendingRepliesRef.current[transferId] = resolve;
      });
      delete pendingRepliesRef.current[transferId];

      if (!accepted) {
        setActiveTransfer(null);
        const rejectedHistory: TransferHistoryEntry[] = files.map((f) => {
          const histId = makeId('hist');
          registerBlob(histId, f);
          return {
            id: histId,
            direction: 'sent',
            fileName: f.name,
            fileSize: f.size,
            fileType: f.type || 'application/octet-stream',
            category: categorizeFile(f.name, f.type).category,
            timestamp: Date.now(),
            status: 'rejected',
            peerCode: code,
            peerName,
            canResend: true,
          };
        });
        appendHistory(rejectedHistory);
        notify(`رفض ${peerName} استلام الملفات`, {
          tone: 'error',
          sound: 'reject',
          browser: true,
        });
        return;
      }

      if (connRef.current !== conn || !conn.open) {
        setActiveTransfer(null);
        notify('انقطع الاتصال قبل بدء النقل', { tone: 'warning' });
        return;
      }

      cancelSendRef.current = false;
      let sentTotal = 0;
      let lastSampleTime = Date.now();
      let lastSampleBytes = 0;
      let smoothedSpeed = 0;
      const sentIds: string[] = [];

      setActiveTransfer((prev) =>
        prev && prev.id === transferId
          ? {
              ...prev,
              waitingApproval: false,
              startedAt: Date.now(),
              files: prev.files.map((f, idx) => (idx === 0 ? { ...f, status: 'active' } : f)),
            }
          : prev
      );

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let fileSent = 0;

        setActiveTransfer((prev) => {
          if (!prev || prev.id !== transferId) return prev;
          return {
            ...prev,
            currentFileIndex: i,
            files: prev.files.map((f, idx) => (idx === i ? { ...f, status: 'active' } : f)),
          };
        });

        for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
          if (cancelSendRef.current || connRef.current !== conn) {
            if (connRef.current === conn) {
              conn.send({ t: 'cancel' } satisfies WireCancel);
            }
            const cancelledHistory: TransferHistoryEntry[] = files.slice(i).map((f) => {
              const histId = makeId('hist');
              registerBlob(histId, f);
              return {
                id: histId,
                direction: 'sent',
                fileName: f.name,
                fileSize: f.size,
                fileType: f.type || 'application/octet-stream',
                category: categorizeFile(f.name, f.type).category,
                timestamp: Date.now(),
                status: 'cancelled',
                peerCode: code,
                peerName,
                canResend: true,
              };
            });
            appendHistory(cancelledHistory);
            if (sentIds.length) {
              appendMessage({
                id: makeId('msg'),
                direction: 'sent',
                kind: 'file',
                historyIds: sentIds,
                timestamp: Date.now(),
                peerCode: code,
                peerName,
              });
            }
            setActiveTransfer(null);
            notify('تم إلغاء الإرسال', { tone: 'warning', sound: 'reject' });
            return;
          }

          const getPeerState = () =>
            conn as unknown as { dataChannel?: RTCDataChannel; bufferSize?: number };

          while (true) {
            if (cancelSendRef.current || connRef.current !== conn) break;
            const { dataChannel: dc, bufferSize = 0 } = getPeerState();
            const buffered = dc ? dc.bufferedAmount : 0;
            if (buffered <= MAX_BUFFERED_BYTES && bufferSize === 0) break;
            await new Promise((r) => setTimeout(r, 12));
          }

          if (cancelSendRef.current || connRef.current !== conn) {
            continue;
          }

          let buf: ArrayBuffer;
          try {
            buf = await readFileSlice(file.slice(offset, offset + CHUNK_SIZE));
          } catch {
            if (connRef.current === conn) {
              conn.send({ t: 'cancel' } satisfies WireCancel);
            }
            setActiveTransfer(null);
            notify('تعذّر قراءة الفيديو أو الملف من الجهاز', {
              description: 'تأكد من تحميل الفيديو محلياً على الآيفون (ليس في iCloud فقط) ثم أعد المحاولة.',
              tone: 'error',
              sound: 'reject',
            });
            return;
          }

          let sentChunk = false;
          for (let attempt = 0; attempt < 6; attempt++) {
            if (cancelSendRef.current || connRef.current !== conn || !conn.open) break;
            try {
              conn.send({ t: 'c', d: buf } satisfies WireChunk);
              sentChunk = true;
              break;
            } catch {
              await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
            }
          }

          if (!sentChunk) {
            if (connRef.current === conn) {
              try {
                conn.send({ t: 'cancel' } satisfies WireCancel);
              } catch {
                // ignore
              }
            }
            setActiveTransfer(null);
            notify('انقطع إرسال الفيديو بسبب امتلاء قناة النقل', {
              description: 'تأكد من إبقاء الشاشة مفتوحة على الجهازين وحاول مجدداً.',
              tone: 'error',
              sound: 'reject',
            });
            return;
          }

          fileSent += buf.byteLength;
          sentTotal += buf.byteLength;

          const nowSample = Date.now();
          const dt = (nowSample - lastSampleTime) / 1000;
          if (dt >= 0.25 || offset + CHUNK_SIZE >= file.size) {
            const inst = dt > 0 ? (sentTotal - lastSampleBytes) / dt : 0;
            smoothedSpeed = smoothedSpeed > 0 ? smoothedSpeed * 0.6 + inst * 0.4 : inst;
            lastSampleTime = nowSample;
            lastSampleBytes = sentTotal;

            const remaining = Math.max(0, totalBytes - sentTotal);
            const eta = smoothedSpeed > 100 ? remaining / smoothedSpeed : null;

            setActiveTransfer((prev) => {
              if (!prev || prev.id !== transferId) return prev;
              return {
                ...prev,
                transferredBytes: Math.min(totalBytes, sentTotal),
                speedBytesPerSec: smoothedSpeed,
                etaSeconds: eta,
                files: prev.files.map((f, idx) =>
                  idx === i ? { ...f, transferred: Math.min(f.size, fileSent), status: 'active' } : f
                ),
              };
            });
          }
        }

        if (connRef.current !== conn || !conn.open) {
          setActiveTransfer(null);
          notify('انقطع الاتصال أثناء النقل', { tone: 'warning', sound: 'reject' });
          return;
        }
        try {
          conn.send({ t: 'eof' } satisfies WireEof);
        } catch {
          setActiveTransfer(null);
          notify('انقطع الاتصال أثناء إتمام الملف', { tone: 'warning', sound: 'reject' });
          return;
        }
        const histId = makeId('hist');
        registerBlob(histId, file);
        sentIds.push(histId);

        appendHistory([
          {
            id: histId,
            direction: 'sent',
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type || 'application/octet-stream',
            category: categorizeFile(file.name, file.type).category,
            timestamp: Date.now(),
            status: 'success',
            peerCode: code,
            peerName,
            canResend: true,
          },
        ]);

        setActiveTransfer((prev) => {
          if (!prev || prev.id !== transferId) return prev;
          return {
            ...prev,
            files: prev.files.map((f, idx) =>
              idx === i ? { ...f, transferred: f.size, status: 'done' } : f
            ),
          };
        });
      }

      appendMessage({
        id: makeId('msg'),
        direction: 'sent',
        kind: 'file',
        historyIds: sentIds,
        timestamp: Date.now(),
        peerCode: code,
        peerName,
      });

      setActiveTransfer(null);
      notify(`اكتمل إرسال ${files.length} ملف`, {
        description: `إلى ${peerName}`,
        tone: 'success',
        sound: 'complete',
        browser: true,
      });
    },
    [appendHistory, appendMessage, connectedCode, getDeviceDisplayName, notify, registerBlob]
  );

  const cancelTransfer = useCallback(() => {
    cancelSendRef.current = true;
    const active = activeTransfer;
    if (!active) return;

    if (active.waitingApproval) {
      const resolver = pendingRepliesRef.current[active.id];
      if (resolver) resolver(false);
      delete pendingRepliesRef.current[active.id];
      connRef.current?.send({ t: 'cancel' } satisfies WireCancel);
      setActiveTransfer(null);
      return;
    }

    if (active.direction === 'receive' && incomingRef.current) {
      const inc = incomingRef.current;
      connRef.current?.send({ t: 'cancel' } satisfies WireCancel);
      const cancelledEntries: TransferHistoryEntry[] = inc.files
        .slice(inc.currentIndex)
        .map((f) => ({
          id: makeId('hist'),
          direction: 'received',
          fileName: f.name,
          fileSize: f.size,
          fileType: f.type,
          category: categorizeFile(f.name, f.type).category,
          timestamp: Date.now(),
          status: 'cancelled',
          peerCode: inc.peerCode,
          peerName: inc.peerName,
          canResend: false,
        }));
      if (cancelledEntries.length) appendHistory(cancelledEntries);
      incomingRef.current = null;
      setActiveTransfer(null);
      notify('تم إلغاء الاستلام', { tone: 'warning', sound: 'reject' });
    }
  }, [activeTransfer, appendHistory, notify]);

  const sendText = useCallback(
    (rawText: string, kind: 'chat' | 'clipboard' = 'chat') => {
      const text = rawText.trim();
      if (!text) return false;
      const conn = connRef.current;
      const code = connectedCode;
      if (!conn || !conn.open || !code) {
        notify('اتصل بجهاز أولاً قبل الإرسال', { tone: 'warning' });
        return false;
      }

      const id = makeId('msg');
      const ts = Date.now();
      try {
        conn.send({ t: 'txt', id, v: text, kind, ts } satisfies WireTxt);
      } catch {
        notify('تعذّر إرسال الرسالة · تحقق من الاتصال', { tone: 'warning' });
        return false;
      }
      appendMessage({
        id,
        direction: 'sent',
        kind,
        text,
        timestamp: ts,
        peerCode: code,
        peerName: getDeviceDisplayName(code),
      });

      if (kind === 'clipboard') {
        notify('تم إرسال نص الحافظة', { tone: 'success' });
      }
      return true;
    },
    [appendMessage, connectedCode, getDeviceDisplayName, notify]
  );

  const pasteAndSendClipboard = useCallback(async () => {
    if (!connectedCode) {
      notify('اتصل بجهاز أولاً', { tone: 'warning' });
      return false;
    }
    if (!navigator.clipboard?.readText) {
      notify('قراءة الحافظة التلقائية غير مدعومة في هذا المتصفح', {
        description: 'الصق النص يدوياً في خانة الإرسال السريع',
        tone: 'warning',
      });
      return false;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        notify('الحافظة فارغة حالياً', { tone: 'info' });
        return false;
      }
      return sendText(text, 'clipboard');
    } catch {
      notify('تعذّر قراءة الحافظة تلقائياً', {
        description: 'اسمح بالوصول للحافظة أو الصق النص يدوياً في حقل الإرسال',
        tone: 'warning',
      });
      return false;
    }
  }, [connectedCode, notify, sendText]);

  const copyText = useCallback(
    async (text: string, label = 'تم النسخ إلى الحافظة') => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          notify(label, { tone: 'success' });
          return;
        }
      } catch {
        // Fallback for iOS Safari when clipboard API rejects
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        ta.remove();
        if (ok) {
          notify(label, { tone: 'success' });
          return;
        }
      } catch {
        // ignore
      }
      notify('تعذّر النسخ التلقائي', { tone: 'warning' });
    },
    [notify]
  );

  const saveHistoryFile = useCallback(
    async (entry: TransferHistoryEntry) => {
      const blob = blobMapRef.current.get(entry.id);
      if (!blob) {
        notify('الملف غير متاح للحفظ من جلسة سابقة', { tone: 'warning' });
        return;
      }
      const { isIOS } = detectDefaultDevice();
      const file = new File([blob], entry.fileName, {
        type: entry.fileType || blob.type || 'application/octet-stream',
      });

      if (isIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (err) {
          if ((err as { name?: string })?.name === 'AbortError') return;
        }
      }

      const url = getBlobUrl(entry.id) || URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = entry.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    [getBlobUrl, notify]
  );

  const resendHistoryFile = useCallback(
    async (entry: TransferHistoryEntry) => {
      const blob = blobMapRef.current.get(entry.id);
      if (!blob) {
        notify('الملف غير متوفر في الذاكرة لإعادة الإرسال', {
          description: 'اختر الملف من جهازك لإرساله مجدداً',
          tone: 'warning',
        });
        return;
      }
      const file = new File([blob], entry.fileName, {
        type: entry.fileType || blob.type || 'application/octet-stream',
      });
      await sendFiles([file]);
    },
    [notify, sendFiles]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (
          (patch.deviceName !== undefined || patch.deviceKind !== undefined) &&
          connRef.current
        ) {
          try {
            connRef.current.send({
              t: 'hi',
              name: next.deviceName,
              deviceKind: next.deviceKind,
            } satisfies WireHi);
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    []
  );

  const renameTrustedDevice = useCallback((code: string, customName: string) => {
    setTrustedDevices((prev) => {
      const existing = prev[code];
      if (!existing) return prev;
      return {
        ...prev,
        [code]: {
          ...existing,
          customName: customName.trim() || undefined,
        },
      };
    });
  }, []);

  const removeTrustedDevice = useCallback((code: string) => {
    setTrustedDevices((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    notify('تم مسح سجل العمليات', { tone: 'info' });
  }, [notify]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    notify('تم مسح سجل المحادثة', { tone: 'info' });
  }, [notify]);

  const hasFileBlob = useCallback((historyId: string) => {
    return blobMapRef.current.has(historyId);
  }, []);

  return {
    myCode,
    settings,
    updateSettings,
    trustedDevices,
    renameTrustedDevice,
    removeTrustedDevice,
    history,
    clearHistory,
    messages,
    clearMessages,
    connectionState,
    statusMessage,
    connectedCode,
    getDeviceDisplayName,
    connectTo,
    disconnectPeer,
    reconnectServer,
    regenerateCode,
    activeTransfer,
    cancelTransfer,
    incomingOffer,
    respondToOffer,
    sendFiles,
    sendText,
    pasteAndSendClipboard,
    copyText,
    saveHistoryFile,
    resendHistoryFile,
    getBlob,
    getBlobUrl,
    hasFileBlob,
    toasts,
    dismissToast,
    notify,
  };
}
