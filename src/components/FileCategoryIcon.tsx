import {
  FileArchive,
  FileAudio,
  FileCode2,
  FileIcon,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
} from 'lucide-react';
import type { FileCategory } from '../types';
import { getFileExtension } from '../utils/format';

interface FileCategoryIconProps {
  category: FileCategory;
  fileName?: string;
  className?: string;
}

export function FileCategoryIcon({
  category,
  fileName = '',
  className = 'w-5 h-5',
}: FileCategoryIconProps) {
  const ext = getFileExtension(fileName);

  switch (category) {
    case 'image':
      return <ImageIcon className={`${className} text-teal-600 dark:text-teal-400`} aria-hidden="true" />;
    case 'video':
      return <Film className={`${className} text-indigo-600 dark:text-indigo-400`} aria-hidden="true" />;
    case 'pdf':
      return <FileText className={`${className} text-rose-600 dark:text-rose-400`} aria-hidden="true" />;
    case 'audio':
      return <FileAudio className={`${className} text-amber-600 dark:text-amber-400`} aria-hidden="true" />;
    case 'archive':
      return <FileArchive className={`${className} text-orange-600 dark:text-orange-400`} aria-hidden="true" />;
    case 'document':
      if (['xls', 'xlsx', 'csv', 'numbers'].includes(ext)) {
        return <FileSpreadsheet className={`${className} text-emerald-600 dark:text-emerald-400`} aria-hidden="true" />;
      }
      if (['json', 'xml', 'html', 'css', 'js', 'ts', 'tsx', 'jsx', 'sql', 'yaml', 'yml'].includes(ext)) {
        return <FileCode2 className={`${className} text-sky-600 dark:text-sky-400`} aria-hidden="true" />;
      }
      return <FileText className={`${className} text-sky-600 dark:text-sky-400`} aria-hidden="true" />;
    default:
      return <FileIcon className={`${className} text-slate-500 dark:text-slate-400`} aria-hidden="true" />;
  }
}
