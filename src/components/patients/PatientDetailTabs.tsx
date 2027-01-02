import { useState } from 'react';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import { CalendarEventModal } from '@/components/appointments/CalendarEventModal';
import { PatientReportsList } from '@/components/patients/PatientReportsList';
import { assets } from '@/lib/assets';
import { loadCalendarEventDetail } from '@/lib/api/loadCalendarEventDetail';
import { mapAppointmentRecordToCalendarDetail } from '@/lib/api/mappers';
import type {
  AppointmentRecord,
  CalendarEventDetail,
  PatientDetail,
  PatientTreatmentFollowUp,
} from '@/types';
import { formatConsultationTypeLabel } from '@/lib/api/mappers';
import { formatToDDMMYYYY } from '@/lib/utils';
import type { PatientDetailTab } from '@/types/patientDetail';

interface PatientDetailHeaderProps {
  patient: PatientDetail;
  activeTab: PatientDetailTab;
  onTabChange: (tab: PatientDetailTab) => void;
}
 
const detailTabs: { id: PatientDetailTab; label: string }[] = [
  { id: 'personal', label: 'Personal Information' },
  { id: 'medical', label: 'Medical Assessment' },
  { id: 'treatment', label: 'Treatment & Follow Up' },
  { id: 'billing', label: 'Billing & Membership' },
];

const DETAIL_LABEL =
  'align-middle font-sans text-[14px] font-medium leading-5 tracking-normal text-[#737373]';
const DETAIL_VALUE =
  'align-middle font-sans text-sm font-medium leading-5 tracking-normal text-[#404040]';

export function PatientDetailHeader({
  patient,
  activeTab,
  onTabChange,
}: PatientDetailHeaderProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className={DETAIL_LABEL}>Patient ID</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold text-brown">{patient.id}</h2>
            <Badge variant="gold" className="rounded-md px-3 py-1">
              {patient.treatmentStatus}
            </Badge>
          </div>
        </div>
        <div className="text-right">
          <p className={DETAIL_LABEL}>Dosha</p>
          <p className="text-xl font-bold text-gold">{patient.dosha}</p>
        </div>
      </div>

      <div className="border-t border-[#ebe4d8] pt-4">
        <UnderlineTabs tabs={detailTabs} activeTab={activeTab} onChange={onTabChange} />
      </div>
    </div>
  );
}

function InfoGrid({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-2">
          <p className={DETAIL_LABEL}>{item.label}</p>
          <p className={DETAIL_VALUE}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}

function InfoList({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label} className="flex justify-between gap-4">
          <span className={DETAIL_LABEL}>{item.label}</span>
          <span className={`text-right ${DETAIL_VALUE}`}>{item.value}</span>
        </div>
      ))}
    </div>
  );
}

function SectionBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-[#FAF9F5] p-4">
      <h3 className="mb-3 font-sans text-[16px] font-medium leading-[150%] tracking-normal text-[#422C23]">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function PersonalInfoTab({ patient }: { patient: PatientDetail }) {
  const info = patient.personalInfo;

  return (
    <div className="space-y-4">
      <SectionBlock title="Basic Information">
        <InfoGrid
          items={[
            { label: 'Name', value: patient.name },
            { label: 'Gender', value: info.gender },
            { label: 'Age', value: info.age },
            { label: 'DOB', value: formatToDDMMYYYY(info.dob) },
            { label: 'Service Type', value: displayBillingText(info.serviceType) },
            { label: 'Registration Date', value: formatToDDMMYYYY(info.registrationDate) },
            { label: 'Assigned Doctor', value: info.assignedDoctor },
            { label: 'Therapy Duration', value: info.therapyDuration },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Contact Information">
        <InfoList
          items={[
            { label: 'Mobile No.', value: patient.phone },
            { label: 'Email', value: info.email },
            { label: 'City / State', value: formatCityState(info.city, info.state) },
            { label: 'Address', value: info.address?.trim() || '—' },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Emergency Contact">
        <InfoGrid
          items={[
            { label: 'Name', value: info.emergencyName },
            { label: 'Relation', value: info.emergencyRelation },
            { label: 'Mobile No.', value: info.emergencyPhone },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Identification & Admin">
        <InfoGrid
          items={[
            { label: 'Patient ID', value: patient.id },
            { label: 'ID Proof type', value: info.idProofType },
            { label: 'ID No.', value: info.idProofNumber },
            { label: 'Occupation', value: info.occupation },
            { label: 'Insurance Details', value: info.insuranceDetails },
          ]}
        />
      </SectionBlock>
    </div>
  );
}

export function MedicalAssessmentTab({ patient }: { patient: PatientDetail }) {
  const m = patient.medicalAssessment;

  return (
    <div className="space-y-4">
      <SectionBlock title="Ayurvedic Assessment">
        <InfoGrid
          items={[
            { label: 'Dosha', value: m.doshaName ?? '—' },
            { label: 'Body Constitution', value: m.bodyConstitution },
            { label: 'Current Imbalance', value: m.currentImbalance },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Physical Examination">
        <InfoGrid
          items={[
            { label: 'Weight (kg)', value: m.weight },
            { label: 'Height (cm)', value: m.height },
            { label: 'IBW (kg)', value: m.ibw },
            { label: 'Pulse (bpm)', value: m.pulse },
            { label: 'BP (mmHg)', value: m.bp },
            { label: 'Temperature (°F)', value: m.temperature },
            { label: 'Pallor (Present / Absent)', value: m.pallor },
            { label: 'Icterus (Present / Absent)', value: m.icterus },
            { label: 'Cyanosis (Present / Absent)', value: m.cyanosis },
            { label: 'Lymph Nodes (Palpable / Non-palpable)', value: m.lymphNodes },
            { label: 'Oedema (Present / Absent)', value: m.oedema },
            { label: 'Sensorium (Conscious / Oriented)', value: m.sensorium },
            { label: 'Acidity / Gas (Yes / No)', value: m.acidityGas },
            { label: 'Motion (Normal / Irregular)', value: m.motion },
            { label: 'Micturition (Normal / Abnormal)', value: m.micturition },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Medical History">
        <InfoList
          items={[
            { label: 'Present Medical Conditions', value: m.presentConditions },
            { label: 'Past Medical Conditions', value: m.pastConditions },
            { label: 'Past Surgeries', value: m.pastSurgeries },
            { label: 'Current Medication', value: m.currentMedication },
            { label: 'Allergies', value: m.allergies },
            { label: 'Family History', value: m.familyHistory },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Lifestyle">
        <InfoGrid
          items={[
            { label: 'Diet', value: m.diet },
            { label: 'Sleep', value: m.sleep },
            { label: 'Exercise', value: m.exercise },
            { label: 'Addiction', value: m.addiction ?? '—' },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Systemic Examination">
        <InfoGrid
          items={[
            { label: 'Cardiovascular', value: m.cardiovascular ?? '—' },
            { label: 'Respiratory', value: m.respiratory ?? '—' },
            { label: 'Nervous', value: m.nervous ?? '—' },
            { label: 'Abdomen / GI', value: m.abdomenGi ?? '—' },
            { label: 'Locomotor', value: m.locomotor ?? '—' },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Treatment Plan">
        <InfoList
          items={[
            {
              label: 'Investigation & Plan Suggested',
              value: m.investigationPlan ?? '—',
            },
            { label: 'Plan Taken', value: m.planTaken ?? '—' },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Reports">
        <PatientReportsList reports={m.reports} />
      </SectionBlock>
    </div>
  );
}

function hasPlanValue(value?: string | number) {
  if (value == null) return false;
  const text = String(value).trim();
  return text !== '' && text !== '—' && text !== '-';
}

function displayBillingText(value: unknown): string {
  return formatConsultationTypeLabel(value) || '—';
}

function displayBillingAmount(value: unknown): string {
  const amount = typeof value === 'number' ? value : Number(value);
  return `₹${Number.isFinite(amount) ? amount : 0}`;
}

function formatCityState(city?: string, state?: string) {
  const cityText = city?.trim() ?? '';
  const stateText = state?.trim() ?? '';
  if (cityText && stateText) return `${cityText} / ${stateText}`;
  return cityText || stateText || '—';
}

function asText(value: unknown, fallback = ''): string {
  if (value == null) return fallback;
  if (typeof value === 'string' || typeof value === 'number') {
    const text = String(value).trim();
    return text || fallback;
  }
  if (typeof value === 'object' && 'name' in value) {
    const name = (value as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim()) return name.trim();
  }
  return fallback;
}

function toAppointmentRecord(
  patient: PatientDetail,
  row: PatientTreatmentFollowUp['appointmentHistory'][number],
  index: number,
): AppointmentRecord {
  const date = asText(row.date);
  const usableDate = date && date !== '—' ? date : '';
  return {
    id: asText(row.id, `history-${index}`),
    uhid: asText(patient.secondaryId) || asText(patient.id, '—'),
    patient: asText(patient.name, '—'),
    doctor: asText(row.doctor) || asText(patient.doctor, '—'),
    visitType: asText(row.visitType, 'Consultation'),
    appointmentDate: usableDate ? formatToDDMMYYYY(usableDate) : '—',
    dateCreated: usableDate,
    status: row.status === 'Completed' ? 'Completed' : 'Scheduled',
    patientId: asText(row.patientId) || asText(patient.detailId) || asText(patient.id),
    assignedDoctorId: asText(row.assignedDoctorId) || asText(patient.assignedDoctorId) || undefined,
    registrationDate: usableDate,
    slotTime: asText(row.slotTime) || undefined,
  };
}

function fallbackAppointmentEvent(
  patient: PatientDetail,
  row: PatientTreatmentFollowUp['appointmentHistory'][number],
  index: number,
): CalendarEventDetail {
  return mapAppointmentRecordToCalendarDetail(
    toAppointmentRecord(patient, row, index),
  );
}

export function TreatmentFollowUpTab({
  patient,
  onDownloadPrescription,
}: {
  patient: PatientDetail;
  onDownloadPrescription?: (
    row: PatientTreatmentFollowUp['appointmentHistory'][number],
  ) => void;
}) {
  const t = patient.treatmentFollowUp;
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventDetailLoading, setEventDetailLoading] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventDetail | null>(
    null,
  );
  const hasActivePlan =
    hasPlanValue(t.treatmentName) ||
    hasPlanValue(t.startDate) ||
    hasPlanValue(t.endDate) ||
    hasPlanValue(t.assignedTherapist);

  const openAppointment = async (
    row: PatientTreatmentFollowUp['appointmentHistory'][number],
    index: number,
  ) => {
    let fallback: CalendarEventDetail;
    try {
      fallback = fallbackAppointmentEvent(patient, row, index);
    } catch {
      fallback = {
        id: `history-${index}`,
        title: asText(row.visitType, 'Consultation'),
        appointmentDate: asText(row.date, '—'),
        doctorName: asText(row.doctor) || asText(patient.doctor, '—'),
        doctorRole: 'Ayurvedic Physician',
        patientName: asText(patient.name, '—'),
        patientAge: '—',
        patientGender: '—',
        visitType: asText(row.visitType, 'Consultation'),
        dosha: '—',
        condition: '—',
        lastVisit: '—',
        nextVisit: '—',
      };
    }
    setSelectedEvent(fallback);
    setEventModalOpen(true);
    setEventDetailLoading(true);
    try {
      const record = toAppointmentRecord(patient, row, index);
      const detail = await loadCalendarEventDetail(record);
      setSelectedEvent(detail);
    } catch {
      setSelectedEvent(fallback);
    } finally {
      setEventDetailLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <SectionBlock title="Active Treatment Plan">
        {hasActivePlan ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={`py-2 pr-4 text-left ${DETAIL_LABEL}`}>Treatment Name</th>
                  <th className={`py-2 pr-4 text-left ${DETAIL_LABEL}`}>Start / End Date</th>
                  <th className={`py-2 pr-4 text-left ${DETAIL_LABEL}`}>Total Sessions</th>
                  <th className={`py-2 pr-4 text-left ${DETAIL_LABEL}`}>Sessions Completed</th>
                  <th className={`py-2 pr-4 text-left ${DETAIL_LABEL}`}>Remaining Sessions</th>
                  <th className={`py-2 text-left ${DETAIL_LABEL}`}>Assigned Therapist</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className={`py-2 pr-4 ${DETAIL_VALUE}`}>{t.treatmentName}</td>
                  <td className={`py-2 pr-4 ${DETAIL_VALUE}`}>
                    {t.startDate} - {t.endDate}
                  </td>
                  <td className={`py-2 pr-4 ${DETAIL_VALUE}`}>{t.totalSessions}</td>
                  <td className={`py-2 pr-4 ${DETAIL_VALUE}`}>{t.sessionsCompleted}</td>
                  <td className={`py-2 pr-4 ${DETAIL_VALUE}`}>{t.remainingSessions}</td>
                  <td className={`py-2 ${DETAIL_VALUE}`}>{t.assignedTherapist}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className={DETAIL_VALUE}>No active treatment plan</p>
        )}
      </SectionBlock>

      <SectionBlock title="Upcoming Follow up">
        <InfoList
          items={[
            { label: 'Next Follow-up', value: t.nextFollowUp },
            { label: 'Doctor', value: t.followUpDoctor },
            { label: 'Reminder', value: t.reminder },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Appointment History">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed">
            <thead>
              <tr className="border-b border-gray-100">
                <th className={`py-2 text-left ${DETAIL_LABEL}`}>Visit Type</th>
                <th className={`py-2 text-left ${DETAIL_LABEL}`}>Date</th>
                <th className={`py-2 text-left ${DETAIL_LABEL}`}>Status</th>
                <th className={`py-2 text-left ${DETAIL_LABEL}`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {t.appointmentHistory.map((row, i) => (
                <tr key={row.id ?? i} className="border-b border-gray-50">
                  <td className={`py-3 ${DETAIL_VALUE}`}>{row.visitType}</td>
                  <td className={`py-3 ${DETAIL_VALUE}`}>{formatToDDMMYYYY(row.date)}</td>
                  <td className="py-3">
                    {row.status === 'Completed' || row.status === 'Scheduled' ? (
                      <span className="text-xs font-semibold text-[#2E7D32]">
                        {row.status}
                      </span>
                    ) : (
                      <Badge variant="success">{row.status}</Badge>
                    )}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        className="text-sm font-medium text-gold underline"
                        onClick={() => void openAppointment(row, i)}
                      >
                        View
                      </button>
                      {row.status === 'Completed' && onDownloadPrescription ? (
                        <button
                          type="button"
                          className="text-sm font-medium text-gold underline"
                          onClick={() => onDownloadPrescription(row)}
                        >
                          Download Prescription
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionBlock>

      <CalendarEventModal
        open={eventModalOpen}
        event={selectedEvent}
        loading={eventDetailLoading}
        onClose={() => {
          setEventModalOpen(false);
          setSelectedEvent(null);
        }}
      />
    </div>
  );
}

export function BillingMembershipTab({
  patient,
  onDownloadBill,
  onDownloadPrescription,
}: {
  patient: PatientDetail;
  onDownloadBill?: () => void;
  onDownloadPrescription?: () => void;
}) {
  const b = patient.billing;

  return (
    <div className="space-y-4">
      {onDownloadBill || onDownloadPrescription ? (
        <div className="flex flex-wrap justify-end gap-2">
          {onDownloadPrescription ? (
            <Button
              variant="outline"
              className="gap-2"
              onClick={onDownloadPrescription}
            >
              <AppIcon src={assets.icons.download} className="h-4 w-4" />
              Download Prescription
            </Button>
          ) : null}
          {onDownloadBill ? (
            <Button
              variant="outline"
              className="gap-2"
              onClick={onDownloadBill}
            >
              <AppIcon src={assets.icons.download} className="h-4 w-4" />
              Download Bill
            </Button>
          ) : null}
        </div>
      ) : null}
      <SectionBlock title="Billing & Membership">
        <InfoGrid
          items={[
            { label: 'Package Name', value: b.packageName || '—' },
            { label: 'Validity', value: b.validity || '—' },
            { label: 'Status', value: b.membershipStatus || '—' },
            { label: 'Discount Applied', value: `₹${b.discountApplied}` },
          ]}
        />
      </SectionBlock>

      <SectionBlock title="Billing Details">
        <InfoList
          items={[
            ...(b.billingServices && b.billingServices.length > 0
              ? b.billingServices.flatMap((service, index) => [
                  {
                    label:
                      b.billingServices!.length > 1
                        ? `Service Type ${index + 1}`
                        : 'Service Type',
                    value: displayBillingText(service.serviceType),
                  },
                  {
                    label: 'Service Fees',
                    value: displayBillingAmount(service.serviceFees),
                  },
                  ...(service.packageName || service.packageMasterId
                    ? [
                        {
                          label: 'Package',
                          value: service.packageName || service.packageType || '—',
                        },
                        {
                          label: 'Package Charges',
                          value: `₹${service.packageCharges ?? 0}`,
                        },
                      ]
                    : []),
                ])
              : [
                  { label: 'Service Type', value: displayBillingText(b.serviceType) },
                  { label: 'Service Fees', value: displayBillingAmount(b.serviceFees) },
                  ...(b.packageType && b.packageType !== '—'
                    ? [
                        { label: 'Package Type', value: b.packageType },
                        {
                          label: 'Package Charges',
                          value: `₹${b.packageCharges}`,
                        },
                      ]
                    : []),
                ]),
            ...(b.billingDraftStatus
              ? [
                  {
                    label: 'Billing draft',
                    value: b.billingDraftStatus === 'PENDING' ? 'Pending' : 'Completed',
                  },
                ]
              : []),
            ...(b.discount
              ? [{ label: 'Discount', value: `₹${b.discount}` }]
              : []),
            ...(b.taxRate && b.taxRate !== '—' && b.taxRate !== '0%' && b.taxRate !== '0'
              ? [{ label: 'CGST & SGST', value: b.taxRate }]
              : []),
          ]}
        />
      </SectionBlock>
    </div>
  );
}
