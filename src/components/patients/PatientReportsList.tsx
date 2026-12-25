import { useState } from 'react';
import { Download, Eye } from 'lucide-react';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge } from '@/components/ui/Badge';
import { ReportPreviewModal } from '@/components/patients/ReportPreviewModal';
import { useToast } from '@/app/ToastContext';
import {
  fetchDocumentFile,
  resolveDocumentDownloadUrl,
} from '@/lib/api/documents';
import { triggerBrowserDownload } from '@/lib/documentUpload';
import { assets } from '@/lib/assets';
import { resolveErrorMessage, UI_MESSAGES } from '@/lib/uiMessages';
import type { PatientReport } from '@/types';

interface PatientReportsListProps {
  reports: PatientReport[];
  emptyMessage?: string;
  variant?: 'card' | 'plain';
}

export function PatientReportsList({
  reports,
  emptyMessage = 'No reports uploaded.',
  variant = 'card',
}: PatientReportsListProps) {
  const { showToast } = useToast();
  const [previewReport, setPreviewReport] = useState<PatientReport | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (report: PatientReport) => {
    const downloadUrl = resolveDocumentDownloadUrl(report.downloadUrl, report.id);
    if (!downloadUrl) {
      showToast({
        title: 'Download unavailable',
        message: 'This report is missing a download link.',
      });
      return;
    }

    setDownloadingId(report.id ?? report.name);
    try {
      const blob = await fetchDocumentFile(downloadUrl);
      triggerBrowserDownload(blob, report.name);
    } catch (err) {
      showToast({
        title: 'Download failed',
        message: resolveErrorMessage(err, UI_MESSAGES.error.loadFailed),
      });
    } finally {
      setDownloadingId(null);
    }
  };

  if (reports.length === 0) {
    return <p className="text-sm text-text-muted">{emptyMessage}</p>;
  }

  return (
    <>
      <div className="space-y-2">
        {reports.map((report) => {
          const canOpen = Boolean(
            resolveDocumentDownloadUrl(report.downloadUrl, report.id),
          );
          const rowKey = report.id ?? `${report.name}-${report.time}`;
          return (
            <div
              key={rowKey}
              className={
                variant === 'card'
                  ? 'app-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3'
                  : 'flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 px-4 py-3'
              }
            >
              <div className="flex min-w-0 items-center gap-3">
                {report.type === 'folder' ? (
                  <AppIcon src={assets.icons.folder} className="h-5 w-5" />
                ) : (
                  <AppIcon src={assets.icons.pdf} className="h-5 w-5" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-brown">
                    {report.name}
                  </p>
                  <p className="text-xs text-text-muted">{report.time}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="gold">{report.size}</Badge>
                {canOpen ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewReport(report)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gold hover:bg-gold/10"
                      aria-label={`Preview ${report.name}`}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(report)}
                      disabled={downloadingId === (report.id ?? report.name)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gold hover:bg-gold/10 disabled:opacity-50"
                      aria-label={`Download ${report.name}`}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      <ReportPreviewModal
        report={previewReport}
        onClose={() => setPreviewReport(null)}
      />
    </>
  );
}
