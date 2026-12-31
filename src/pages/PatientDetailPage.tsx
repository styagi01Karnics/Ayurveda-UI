import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useToast } from '@/app/ToastContext';
import {
  BillingMembershipTab,
  MedicalAssessmentTab,
  PatientDetailHeader,
  PersonalInfoTab,
  TreatmentFollowUpTab,
} from '@/components/patients/PatientDetailTabs';
import { BillInvoiceModal } from '@/components/patients/BillInvoiceModal';
import { PatientBreadcrumbs } from '@/components/patients/PatientsTable';
import { PrescriptionPreviewModal } from '@/components/doctors/PrescriptionPreviewModal';
import { AsyncStatus } from '@/components/ui/AsyncStatus';
import { Card } from '@/components/ui/Card';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getInvoices } from '@/lib/api/billing';
import { loadPatientDetail } from '@/lib/api/loadPatientDetail';
import {
  getPrescriptionById,
  getPrescriptionsByPatient,
  type PrescriptionDto,
} from '@/lib/api/prescriptions';
import { resolveErrorMessage, UI_MESSAGES } from '@/lib/uiMessages';
import type { PatientDetail, PatientTreatmentFollowUp } from '@/types';
import type { PatientDetailTab } from '@/types/patientDetail';

function prescriptionTime(prescription: PrescriptionDto): number {
  return new Date(prescription.updatedAt ?? prescription.createdAt ?? 0).getTime();
}

function pickPrescription(
  prescriptions: PrescriptionDto[],
  bookingId?: string,
): PrescriptionDto | undefined {
  const matching = prescriptions
    .filter(
      (item) => !bookingId || item.appointmentBookingId === bookingId,
    )
    .sort((a, b) => prescriptionTime(b) - prescriptionTime(a));
  return matching[0] ?? (bookingId ? undefined : prescriptions[0]);
}

export function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<PatientDetailTab>('personal');
  const [billInvoiceId, setBillInvoiceId] = useState<string | null>(null);
  const [latestInvoiceId, setLatestInvoiceId] = useState<string | null>(null);
  const [prescriptionPreviewOpen, setPrescriptionPreviewOpen] = useState(false);
  const [previewPrescription, setPreviewPrescription] =
    useState<PrescriptionDto | null>(null);
  const [prescriptionLoading, setPrescriptionLoading] = useState(false);

  const { data: patient, loading, error, reload } = useAsyncData(
    async () => {
      if (!patientId) return null;

      const [detail, invoices] = await Promise.all([
        loadPatientDetail(patientId),
        getInvoices({ patientId }).catch(() => []),
      ]);
      setLatestInvoiceId(invoices[0]?.id ?? null);
      return detail;
    },
    null,
    [patientId],
  );

  const canDownloadPrescription = Boolean(
    patient?.hasCompletedAppointment ||
      patient?.treatmentFollowUp.appointmentHistory.some(
        (row) => row.status === 'Completed',
      ),
  );

  const handleDownloadBill = () => {
    if (!latestInvoiceId) {
      showToast({
        title: 'No invoice found',
        message: 'This patient does not have a bill to download yet.',
      });
      return;
    }
    setBillInvoiceId(latestInvoiceId);
  };

  const handleDownloadPrescription = async (
    row?: PatientTreatmentFollowUp['appointmentHistory'][number],
  ) => {
    if (!patient || prescriptionLoading) return;
    setPrescriptionLoading(true);
    try {
      const prescriptions = await getPrescriptionsByPatient(patient.detailId);
      const selected = pickPrescription(prescriptions, row?.id);
      if (!selected) {
        showToast({
          title: 'No prescription found',
          message: row
            ? 'This completed appointment does not have a prescription to download yet.'
            : 'This patient does not have a prescription to download yet.',
        });
        return;
      }
      const enriched = await getPrescriptionById(selected.id).catch(() => selected);
      setPreviewPrescription(enriched);
      setPrescriptionPreviewOpen(true);
    } catch (err) {
      showToast({
        title: 'Could not load prescription',
        message: resolveErrorMessage(err, UI_MESSAGES.error.loadFailed),
      });
    } finally {
      setPrescriptionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PatientBreadcrumbs />

      <AsyncStatus
        loading={loading}
        error={error}
        onRetry={reload}
        empty={!loading && !error && !patient}
        emptyMessage="Patient not found."
      >
        {patient && (
          <Card className="p-5 sm:p-6">
            <PatientDetailHeader
              patient={patient}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />

            <div className="mt-8">
              {activeTab === 'personal' && <PersonalInfoTab patient={patient} />}
              {activeTab === 'medical' && (
                <MedicalAssessmentTab patient={patient} />
              )}
              {activeTab === 'treatment' && (
                <TreatmentFollowUpTab
                  patient={patient}
                  onDownloadPrescription={(row) =>
                    void handleDownloadPrescription(row)
                  }
                />
              )}
              {activeTab === 'billing' && (
                <BillingMembershipTab
                  patient={patient}
                  onDownloadBill={handleDownloadBill}
                  onDownloadPrescription={
                    canDownloadPrescription
                      ? () => void handleDownloadPrescription()
                      : undefined
                  }
                />
              )}
            </div>
          </Card>
        )}
      </AsyncStatus>

      <BillInvoiceModal
        open={Boolean(billInvoiceId)}
        invoiceId={billInvoiceId}
        onClose={() => setBillInvoiceId(null)}
      />

      {patient ? (
        <PrescriptionPreviewModal
          open={prescriptionPreviewOpen}
          onClose={() => {
            setPrescriptionPreviewOpen(false);
            setPreviewPrescription(null);
          }}
          onConfirm={() => undefined}
          patient={patient as PatientDetail}
          prescription={null}
          enriched={previewPrescription}
          printLabel="Download PDF"
        />
      ) : null}

      <button
        type="button"
        onClick={() => navigate('/patients')}
        className="text-sm font-medium text-gold hover:underline"
      >
        ← Back to Patients
      </button>
    </div>
  );
}

export type { PatientDetailTab };
