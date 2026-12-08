import { Laptop, Monitor, Smartphone } from 'lucide-react';
import type { DeviceKind } from '../types';

interface DeviceIconProps {
  kind: DeviceKind;
  className?: string;
}

export function DeviceIcon({ kind, className = 'w-5 h-5' }: DeviceIconProps) {
  switch (kind) {
    case 'iphone':
    case 'android':
      return <Smartphone className={className} aria-hidden="true" />;
    case 'laptop':
      return <Laptop className={className} aria-hidden="true" />;
    case 'desktop':
    default:
      return <Monitor className={className} aria-hidden="true" />;
  }
}

export function deviceKindLabel(kind: DeviceKind): string {
  switch (kind) {
    case 'iphone':
      return 'iPhone / iPad';
    case 'android':
      return 'Android';
    case 'laptop':
      return 'لابتوب';
    case 'desktop':
    default:
      return 'كمبيوتر مكتبي';
  }
}
