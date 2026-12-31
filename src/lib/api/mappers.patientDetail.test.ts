import { describe, expect, it } from 'vitest';
import { mapPatientToDetail } from '@/lib/api/mappers';
import type { PatientDto } from '@/lib/api/types';

const basePatient: PatientDto = {
  id: 'patient-1',
  patientCode: 'PAT-1',
  fullName: 'Rohit',
  gender: 'MALE',
  dateOfBirth: '2000-12-24',
  age: 26,
  preferredLanguage: 'Hindi',
  email: 'anujpanchal073@gmail.com',
  mobileNumber: '9807321456',
  state: '',
  city: '',
  address: '',
  emergencyContactName: '',
  emergencyRelationship: '',
  emergencyPhoneNumber: '',
  idProofType: '',
  idProofNumber: '',
  occupation: '',
  active: true,
};

describe('mapPatientToDetail city and state', () => {
  it('maps city and state from the patient record', () => {
    const detail = mapPatientToDetail({
      ...basePatient,
      city: 'New Delhi',
      state: 'Delhi',
    });

    expect(detail.personalInfo.city).toBe('New Delhi');
    expect(detail.personalInfo.state).toBe('Delhi');
  });

  it('maps alternate city and state keys from the API', () => {
    const detail = mapPatientToDetail({
      ...basePatient,
      cityName: 'Pune',
      stateName: 'Maharashtra',
    } as PatientDto);

    expect(detail.personalInfo.city).toBe('Pune');
    expect(detail.personalInfo.state).toBe('Maharashtra');
  });
});
