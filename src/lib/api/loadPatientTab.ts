import {
  getAppointmentPatients,
  getAppointmentsByStatus,
  type AppointmentPatientsQuery,
} from '@/lib/api/appointments';
import { mapAppointmentDtoToPatientListItem } from '@/lib/api/mappers';
import type { PatientAppointmentListItemDto } from '@/lib/api/types';

function belongsToDoctor(
  assignedDoctorId: string | undefined,
  doctorId: string,
): boolean {
  if (!assignedDoctorId) return true;
  return assignedDoctorId === doctorId;
}

function isClosedBooking(status?: string): boolean {
  const value = (status ?? '').toUpperCase();
  return value.includes('COMPLETE') || value.includes('CANCEL');
}

function matchesSearch(
  item: PatientAppointmentListItemDto,
  search?: string,
): boolean {
  const query = search?.trim().toLowerCase();
  if (!query) return true;
  return [
    item.patientId,
    item.patientCode,
    item.patientDisplayId,
    item.patientFullName,
    item.patientMobileNumber,
  ].some((value) => (value ?? '').toLowerCase().includes(query));
}

function mergeUnique(
  primary: PatientAppointmentListItemDto[],
  extras: PatientAppointmentListItemDto[],
): PatientAppointmentListItemDto[] {
  const seen = new Set(
    primary.map((row) => row.bookingId || row.patientId).filter(Boolean),
  );
  const merged = [...primary];
  for (const extra of extras) {
    const key = extra.bookingId || extra.patientId;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(extra);
  }
  return merged;
}

/** Loads the Patients tab list. Doctors only see their assigned patients. */
export async function loadPatientTabRows(
  query: AppointmentPatientsQuery,
): Promise<PatientAppointmentListItemDto[]> {
  const rows = await getAppointmentPatients(query);
  const doctorId = query.doctorId?.trim();
  const scoped = doctorId
    ? rows.filter((row) => belongsToDoctor(row.assignedDoctorId, doctorId))
    : rows;

  if (!doctorId || query.statusTab !== 'INACTIVE') {
    return scoped;
  }

  const [completed, cancelled] = await Promise.all([
    getAppointmentsByStatus('COMPLETED', doctorId).catch(() => []),
    getAppointmentsByStatus('CANCELLED', doctorId).catch(() => []),
  ]);

  const extras = [...completed, ...cancelled]
    .map(mapAppointmentDtoToPatientListItem)
    .filter(
      (item) =>
        item.patientId &&
        isClosedBooking(String(item.bookingStatus ?? '')) &&
        belongsToDoctor(item.assignedDoctorId, doctorId) &&
        matchesSearch(item, query.search),
    );

  return mergeUnique(scoped, extras);
}
