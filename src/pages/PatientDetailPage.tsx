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
import { AsyncStatus } from '@/components/ui/AsyncStatus';
import { Card } from '@/components/ui/Card';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getInvoices } from '@/lib/api/billing';
import { loadPatientDetail } from '@/lib/api/loadPatientDetail';
import type { PatientDetailTab } from '@/types/patientDetail';

export function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<PatientDetailTab>('personal');
  const [billInvoiceId, setBillInvoiceId] = useState<string | null>(null);
  const [latestInvoiceId, setLatestInvoiceId] = useState<string | null>(null);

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
                <TreatmentFollowUpTab patient={patient} />
              )}
              {activeTab === 'billing' && (
                <BillingMembershipTab
                  patient={patient}
                  onDownloadBill={handleDownloadBill}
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
