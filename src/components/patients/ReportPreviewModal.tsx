import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  fetchDocumentFile,
  resolveDocumentDownloadUrl,
} from '@/lib/api/documents';
import {
  canPreviewDocument,
  isImageDocument,
  triggerBrowserDownload,
} from '@/lib/documentUpload';
import { resolveErrorMessage, UI_MESSAGES } from '@/lib/uiMessages';
import type { PatientReport } from '@/types';

interface ReportPreviewModalProps {
  report: PatientReport | null;
  onClose: () => void;
}

export function ReportPreviewModal({ report, onClose }: ReportPreviewModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!report) {
      setPreviewUrl(null);
      setError(null);
      setLoading(false);
      return;
    }

    const downloadUrl = resolveDocumentDownloadUrl(report.downloadUrl, report.id);
    if (!downloadUrl) {
      setError('This report is missing a download link.');
      setPreviewUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    setPreviewUrl(null);

    void fetchDocumentFile(downloadUrl)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(resolveErrorMessage(err, UI_MESSAGES.error.loadFailed));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [report]);

  const handleDownload = async () => {
    if (!report) return;
    const downloadUrl = resolveDocumentDownloadUrl(report.downloadUrl, report.id);
    if (!downloadUrl) return;
    setDownloading(true);
    try {
      const blob = await fetchDocumentFile(downloadUrl);
      triggerBrowserDownload(blob, report.name);
    } catch (err) {
      setError(resolveErrorMessage(err, UI_MESSAGES.error.loadFailed));
    } finally {
      setDownloading(false);
    }
  };

  const previewable = report
    ? canPreviewDocument(report.fileType, report.name)
    : false;
  const imagePreview = report
    ? isImageDocument(report.fileType, report.name)
    : false;

  return (
    <Modal
      open={Boolean(report)}
      onClose={onClose}
      title={report?.name ?? 'Report preview'}
      subtitle={report?.time}
      size="2xl"
      footer={
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => void handleDownload()} disabled={downloading}>
            {downloading ? 'Downloading…' : 'Download'}
          </Button>
        </div>
      }
    >
      {loading ? (
        <p className="py-16 text-center text-sm text-text-muted">Loading preview…</p>
      ) : error ? (
        <p className="py-16 text-center text-sm text-danger">{error}</p>
      ) : previewUrl && previewable && imagePreview ? (
        <img
          src={previewUrl}
          alt={report?.name ?? 'Report preview'}
          className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg"
        />
      ) : previewUrl && previewable ? (
        <iframe
          title={report?.name ?? 'Report preview'}
          src={previewUrl}
          className="h-[70vh] w-full rounded-lg border border-gray-100"
        />
      ) : (
        <p className="py-16 text-center text-sm text-text-muted">
          Preview is not available for this file type. Download the report to open it.
        </p>
      )}
    </Modal>
  );
}
