import {
  getAppointmentsByPatientId,
  getMedicalAssessmentByPatientId,
} from '@/lib/api/appointments';
import { getDoctorById } from '@/lib/api/doctors';
import {
  mapAppointmentRecordToCalendarDetail,
} from '@/lib/api/mappers';
import {
  resolveCalendarEventTitle,
} from '@/lib/calendarEventAvatars';
import { getPatientById } from '@/lib/api/patients';
import { parseAppointmentDateTime } from '@/lib/calendarUtils';
import type { AppointmentDto } from '@/lib/api/types';
import type { AppointmentRecord, CalendarEventDetail } from '@/types';

function formatVisitDate(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value.includes('T') ? value : `${value.slice(0, 10)}T09:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function appointmentInstant(dto: AppointmentDto): number {
  const date =
    dto.registrationDate ??
    dto.appointmentDate ??
    dto.scheduleDate ??
    dto.createdAt ??
    '';
  const time = dto.slotTime ?? dto.scheduleTime ?? '';
  const parsed = parseAppointmentDateTime({
    id: String(dto.id ?? ''),
    uhid: '',
    patient: '',
    doctor: '',
    visitType: 'Consultation',
    appointmentDate: '',
    dateCreated: date.slice(0, 10),
    status: 'Scheduled',
    registrationDate: date.slice(0, 10),
    slotTime: time,
  });
  return parsed?.getTime() ?? 0;
}

function resolveVisitHistory(
  appointments: AppointmentDto[],
  current: AppointmentRecord,
): { lastVisit: string; nextVisit: string } {
  const currentTime =
    parseAppointmentDateTime(current)?.getTime() ?? Date.now();

  const sorted = [...appointments].sort(
    (a, b) => appointmentInstant(a) - appointmentInstant(b),
  );

  let lastVisit = '—';
  let nextVisit = '—';

  for (const item of sorted) {
    const instant = appointmentInstant(item);
    if (instant <= 0) continue;
    const dateLabel = formatVisitDate(
      item.registrationDate ?? item.appointmentDate ?? item.scheduleDate,
    );

    if (instant < currentTime) {
      lastVisit = dateLabel;
    } else if (instant > currentTime && nextVisit === '—') {
      nextVisit = dateLabel;
    }
  }

  return { lastVisit, nextVisit };
}

export async function loadCalendarEventDetail(
  record: AppointmentRecord,
): Promise<CalendarEventDetail> {
  const fallback = mapAppointmentRecordToCalendarDetail(record);

  if (!record.patientId) {
    return fallback;
  }

  try {
    const [patient, appointments, medicalAssessment, doctor] = await Promise.all([
      getPatientById(record.patientId).catch(() => null),
      getAppointmentsByPatientId(record.patientId).catch(() => []),
      getMedicalAssessmentByPatientId(record.patientId).catch(() => null),
      record.assignedDoctorId
        ? getDoctorById(record.assignedDoctorId).catch(() => null)
        : Promise.resolve(null),
    ]);

    const { lastVisit, nextVisit } = resolveVisitHistory(appointments, record);
    const doshaName = medicalAssessment?.ayurvedicAssessment?.dosha?.name;
    const currentImbalances =
      medicalAssessment?.ayurvedicAssessment?.currentImbalances;
    const pastConditions =
      medicalAssessment?.medicalHistory?.pastMedicalConditions;
    const condition =
      (typeof currentImbalances === 'string' && currentImbalances.trim()) ||
      (typeof pastConditions === 'string' && pastConditions.trim()) ||
      '—';

    const doctorName =
      doctor?.name ||
      doctor?.doctorName ||
      record.doctor ||
      fallback.doctorName;

    const doctorRole =
      (typeof doctor?.specialization === 'string' && doctor.specialization.trim()) ||
      (typeof doctor?.qualification === 'string' && doctor.qualification.trim()) ||
      fallback.doctorRole;

    const genderValue =
      typeof patient?.gender === 'string' ? patient.gender.trim() : '';
    const gender = genderValue
      ? genderValue.charAt(0).toUpperCase() + genderValue.slice(1).toLowerCase()
      : '—';

    const doctorLabel =
      typeof doctorName === 'string' && doctorName.trim()
        ? doctorName.trim()
        : fallback.doctorName;

    return {
      id: record.id,
      title: resolveCalendarEventTitle(record.visitType),
      appointmentDate: record.appointmentDate,
      doctorName: /^dr\.?\s/i.test(doctorLabel) ? doctorLabel : `Dr. ${doctorLabel}`,
      doctorRole,
      patientName:
        typeof patient?.fullName === 'string' && patient.fullName.trim()
          ? patient.fullName
          : record.patient,
      patientAge: patient?.age != null ? `${patient.age}yrs` : '—',
      patientGender: gender,
      visitType: record.visitType,
      dosha: typeof doshaName === 'string' && doshaName.trim() ? doshaName.trim() : '—',
      condition,
      lastVisit,
      nextVisit,
    };
  } catch {
    return fallback;
  }
}
