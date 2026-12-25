import type { DocumentTypeApi } from '@/lib/api/documents';
import type { PatientReport } from '@/types';

/** Broad accept list for clinical documents (PDF, Office, images, text, etc.). */
export const DOCUMENT_UPLOAD_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.jpg,.jpeg,.png,.gif,.webp,.bmp,.tif,.tiff,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/csv,image/*';

export const DOCUMENT_UPLOAD_HINT =
  'PDF, Word, Excel, PowerPoint, images, and other common formats';

export const DOCUMENT_SECTIONS: {
  label: string;
  type: DocumentTypeApi;
}[] = [
  { label: 'Past Medical Reports', type: 'PAST_MEDICAL_REPORT' },
  { label: 'Prescriptions', type: 'PRESCRIPTION' },
  { label: 'Lab Reports', type: 'LAB_REPORT' },
];

export function formatDocumentFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function mapDocumentToReport(document: {
  id?: string;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  downloadUrl?: string;
  documentType?: string;
}): PatientReport {
  return {
    id: document.id,
    name: document.fileName || 'Document',
    size: formatDocumentFileSize(document.fileSize ?? 0),
    time:
      DOCUMENT_SECTIONS.find((section) => section.type === document.documentType)
        ?.label ??
      document.documentType?.replace(/_/g, ' ') ??
      'Uploaded',
    type: 'file',
    fileType: document.fileType,
    downloadUrl: document.downloadUrl,
  };
}

export function canPreviewDocument(fileType?: string, fileName?: string) {
  const type = (fileType ?? '').toLowerCase();
  const name = (fileName ?? '').toLowerCase();
  return (
    type.includes('pdf') ||
    type.startsWith('image/') ||
    /\.(pdf|png|jpe?g|gif|webp|bmp|svg)$/.test(name)
  );
}

export function isImageDocument(fileType?: string, fileName?: string) {
  const type = (fileType ?? '').toLowerCase();
  const name = (fileName ?? '').toLowerCase();
  return type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name);
}

export function triggerBrowserDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
