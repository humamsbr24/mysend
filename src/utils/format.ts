import type { DeviceKind, FileCategory } from '../types';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0.0 MB/s';
  if (bytesPerSec < 1024 * 1024) {
    return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  }
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return 'جارٍ الحساب…';
  if (seconds < 1) return 'أقل من ثانية';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `${rounded} ثانية`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins < 60) {
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} د`;
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs} س ${remMins} د`;
}

export function formatTime(ts: number): string {
  return new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function formatDateTime(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeStr = new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  if (isToday) {
    return `اليوم · ${timeStr}`;
  }

  const dateStr = new Intl.DateTimeFormat('ar-EG', {
    month: 'short',
    day: 'numeric',
  }).format(date);

  return `${dateStr} · ${timeStr}`;
}

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx === -1 || idx === name.length - 1) return '';
  return name.slice(idx + 1).toLowerCase();
}

export function categorizeFile(
  name: string,
  mimeType: string
): { category: FileCategory; label: string; ext: string } {
  const ext = getFileExtension(name);
  const mime = (mimeType || '').toLowerCase();

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'heic', 'avif', 'bmp'].includes(ext)) {
    return { category: 'image', label: 'صورة', ext: ext.toUpperCase() || 'IMG' };
  }
  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'].includes(ext)) {
    return { category: 'video', label: 'فيديو', ext: ext.toUpperCase() || 'VID' };
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return { category: 'pdf', label: 'ملف PDF', ext: 'PDF' };
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'].includes(ext)) {
    return { category: 'audio', label: 'ملف صوتي', ext: ext.toUpperCase() || 'AUD' };
  }
  if (
    mime.startsWith('text/') ||
    ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md', 'csv', 'json', 'xml', 'rtf', 'pages', 'numbers'].includes(ext) ||
    mime.includes('word') ||
    mime.includes('spreadsheet') ||
    mime.includes('presentation') ||
    mime.includes('json')
  ) {
    return { category: 'document', label: 'مستند', ext: ext.toUpperCase() || 'DOC' };
  }
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2'].includes(ext) || mime.includes('zip') || mime.includes('compressed')) {
    return { category: 'archive', label: 'أرشيف مضغوط', ext: ext.toUpperCase() || 'ZIP' };
  }

  return { category: 'other', label: 'ملف', ext: ext.toUpperCase() || 'FILE' };
}

export function isTextPreviewable(name: string, mimeType: string, size: number): boolean {
  if (size > 1024 * 1024 * 2) return false;
  const ext = getFileExtension(name);
  const mime = (mimeType || '').toLowerCase();
  return (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    ['txt', 'md', 'json', 'csv', 'log', 'js', 'ts', 'tsx', 'jsx', 'html', 'css', 'yaml', 'yml', 'xml', 'sql'].includes(ext)
  );
}

export function isPreviewableFile(name: string, mimeType: string, size: number): boolean {
  const { category } = categorizeFile(name, mimeType);
  if (category === 'image' || category === 'video' || category === 'pdf' || category === 'audio') {
    return true;
  }
  return isTextPreviewable(name, mimeType, size);
}

export function detectDefaultDevice(): { name: string; kind: DeviceKind; isIOS: boolean } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform : '';
  const touchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (platform === 'MacIntel' && touchPoints > 1);

  if (/iPhone|iPod/.test(ua)) {
    return { name: 'iPhone الشخصي', kind: 'iphone', isIOS: true };
  }
  if (isIOS) {
    return { name: 'iPad الشخصي', kind: 'iphone', isIOS: true };
  }
  if (/Android/.test(ua)) {
    return { name: 'هاتف Android', kind: 'android', isIOS: false };
  }
  if (/Mac|Win|Linux/.test(ua) && /Mobile|Tablet/.test(ua) === false) {
    return { name: 'كمبيوتر المكتب', kind: 'desktop', isIOS: false };
  }
  return { name: 'لابتوب المنزل', kind: 'laptop', isIOS: false };
}

export function splitTextWithLinks(text: string): Array<{ type: 'text' | 'link'; value: string }> {
  const urlRegex = /(https?:\/\/[^\s<>"']+)/g;
  const parts: Array<{ type: 'text' | 'link'; value: string }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = urlRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'link', value: match[0] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return parts.length ? parts : [{ type: 'text', value: text }];
}

export const DEVICE_NAME_PRESETS = [
  'iPhone الشخصي',
  'كمبيوتر المكتب',
  'لابتوب المنزل',
  'جهاز العمل',
];

export function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
}

