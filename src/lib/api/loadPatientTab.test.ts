import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAppointmentPatients,
  getAppointmentsByStatus,
} from '@/lib/api/appointments';
import { loadPatientTabRows } from '@/lib/api/loadPatientTab';
import { mapPatientAppointmentListItemToPatientRecord } from '@/lib/api/mappers';

describe('loadPatientTabRows', () => {
  beforeEach(() => {
    vi.mocked(getAppointmentPatients).mockReset();
    vi.mocked(getAppointmentsByStatus).mockReset();
  });

  it('keeps a receptionist list unfiltered', async () => {
    vi.mocked(getAppointmentPatients).mockResolvedValue([
      {
        bookingId: 'b-1',
        patientId: 'p-1',
        patientCode: 'GAN-DL-PT-00017',
        patientFullName: 'Rajan Singh',
        assignedDoctorId: 'doc-1',
        bookingStatus: 'SCHEDULED',
      },
      {
        bookingId: 'b-2',
        patientId: 'p-2',
        patientCode: 'GAN-DL-PT-00018',
        patientFullName: 'Other Patient',
        assignedDoctorId: 'doc-2',
        bookingStatus: 'SCHEDULED',
      },
    ]);

    const rows = await loadPatientTabRows({ statusTab: 'ACTIVE' });
    expect(rows).toHaveLength(2);
    expect(getAppointmentsByStatus).not.toHaveBeenCalled();
  });

  it('shows a doctor only their patients, including completed ones missing from the inactive list', async () => {
    vi.mocked(getAppointmentPatients).mockResolvedValue([]);
    vi.mocked(getAppointmentsByStatus).mockImplementation(async (status) => {
      if (status === 'COMPLETED') {
        return [
          {
            id: 'b-done',
            bookingId: 'b-done',
            patientId: 'p-rajan',
            assignedDoctorId: 'doc-1',
            bookingStatus: 'COMPLETED',
            registrationDate: '2026-12-26',
            slotTime: '10:00:00',
            patient: {
              id: 'p-rajan',
              patientCode: 'GAN-DL-PT-00017',
              fullName: 'Rajan Singh',
              gender: 'MALE',
              dateOfBirth: '1990-01-01',
              age: 36,
              preferredLanguage: 'Hindi',
              email: 'rajan@example.com',
              mobileNumber: '9876543210',
              state: 'Delhi',
              city: 'New Delhi',
              address: 'Delhi',
              emergencyContactName: 'Contact',
              emergencyRelationship: 'Parent',
              emergencyPhoneNumber: '9876543211',
              idProofType: 'AADHAAR',
              idProofNumber: '1234',
              occupation: 'Engineer',
              active: true,
            },
          },
        ];
      }
      return [];
    });

    const rows = await loadPatientTabRows({
      statusTab: 'INACTIVE',
      doctorId: 'doc-1',
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.patientId).toBe('p-rajan');
    const record = mapPatientAppointmentListItemToPatientRecord(rows[0]!, 'inactive');
    expect(record.id).toBe('#GAN-DL-PT-00017');
    expect(record.status).toBe('Completed');
  });

  it('drops another doctor’s patients from a doctor list', async () => {
    vi.mocked(getAppointmentPatients).mockResolvedValue([
      {
        bookingId: 'b-1',
        patientId: 'p-1',
        patientCode: 'GAN-DL-PT-00017',
        patientFullName: 'Rajan Singh',
        assignedDoctorId: 'doc-1',
        bookingStatus: 'SCHEDULED',
      },
      {
        bookingId: 'b-2',
        patientId: 'p-2',
        patientCode: 'GAN-DL-PT-00018',
        patientFullName: 'Other Patient',
        assignedDoctorId: 'doc-2',
        bookingStatus: 'SCHEDULED',
      },
    ]);

    const rows = await loadPatientTabRows({
      statusTab: 'ACTIVE',
      doctorId: 'doc-1',
    });
    expect(rows.map((row) => row.patientId)).toEqual(['p-1']);
  });
});
