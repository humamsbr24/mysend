export type DeviceKind = 'iphone' | 'android' | 'laptop' | 'desktop';

export type ThemeMode = 'auto' | 'light' | 'dark';

export type FileViewMode = 'list' | 'grid';

export type FileCategory =
  | 'image'
  | 'video'
  | 'pdf'
  | 'audio'
  | 'document'
  | 'archive'
  | 'other';

export interface TrustedDevice {
  code: string;
  name: string;
  customName?: string;
  deviceKind: DeviceKind;
  lastConnectedAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  deviceName: string;
  deviceKind: DeviceKind;
  soundEnabled: boolean;
  browserNotifications: boolean;
  fileViewMode: FileViewMode;
  autoAcceptTrusted: boolean;
}

export interface TransferFileProgress {
  index: number;
  name: string;
  size: number;
  type: string;
  transferred: number;
  status: 'pending' | 'active' | 'done' | 'cancelled' | 'rejected';
}

export interface ActiveTransferState {
  id: string;
  direction: 'send' | 'receive';
  peerCode: string;
  peerName: string;
  files: TransferFileProgress[];
  currentFileIndex: number;
  totalBytes: number;
  transferredBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  startedAt: number;
  waitingApproval?: boolean;
}

export interface TransferHistoryEntry {
  id: string;
  direction: 'sent' | 'received';
  fileName: string;
  fileSize: number;
  fileType: string;
  category: FileCategory;
  timestamp: number;
  status: 'success' | 'cancelled' | 'rejected';
  peerCode: string;
  peerName: string;
  canResend?: boolean;
}

export interface ChatMessage {
  id: string;
  direction: 'sent' | 'received';
  kind: 'chat' | 'clipboard' | 'file';
  text?: string;
  historyIds?: string[];
  timestamp: number;
  peerCode: string;
  peerName: string;
}

export interface IncomingOffer {
  id: string;
  peerCode: string;
  peerName: string;
  files: Array<{ name: string; size: number; type: string }>;
  receivedAt: number;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export type ActiveTab = 'transfer' | 'chat' | 'devices' | 'history' | 'settings';

export type ConnectionState = 'initializing' | 'ready' | 'connecting' | 'connected' | 'reconnecting' | 'error';
