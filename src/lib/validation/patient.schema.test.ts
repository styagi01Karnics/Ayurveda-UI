import { describe, expect, it } from 'vitest';
import {
  buildBookingSteps,
  followUpSchema,
  normalizeIndianMobileInput,
  patientStep1BookingSchema,
  patientStep3Schema,
} from '@/lib/validation/patient.schema';

const masters = [
  { id: 'ct-consultation', name: 'CONSULTATION' },
  { id: 'ct-therapy', name: 'THERAPY' },
  { id: 'ct-category', name: 'CATEGORY' },
];

const futureIsoDate = (() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const validStep1 = {
  fullName: 'Khushi Shroff',
  gender: 'Female',
  dateOfBirth: '1995-05-15',
  mobileNumber: '9876543210',
  consultationTypeIds: ['ct-consultation'],
  registrationDate: futureIsoDate,
  assignedDoctor: 'doc-1',
  appointmentTime: '10:00',
  permanentAddress: 'Andheri West',
};

describe('normalizeIndianMobileInput', () => {
  it('keeps a 10-digit Indian mobile number', () => {
    expect(normalizeIndianMobileInput('9876543210')).toBe('9876543210');
  });

  it('strips +91 and non-digits down to 10 digits', () => {
    expect(normalizeIndianMobileInput('+91 98765 43210')).toBe('9876543210');
  });
});

describe('patientStep1BookingSchema', () => {
  it('accepts minimal required personal information', () => {
    expect(patientStep1BookingSchema.safeParse(validStep1).success).toBe(true);
  });

  it('rejects missing consultation types', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      consultationTypeIds: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid mobile number', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      mobileNumber: '123',
    });
    expect(result.success).toBe(false);
  });

  it('rejects mobile numbers that are not Indian 10-digit numbers', () => {
    for (const mobileNumber of ['5876543210', '987654321', '98765432101', '98765abcde']) {
      const result = patientStep1BookingSchema.safeParse({
        ...validStep1,
        mobileNumber,
      });
      expect(result.success).toBe(false);
    }
  });

  it('accepts a valid Indian 10-digit mobile number', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      mobileNumber: '6987654321',
    });
    expect(result.success).toBe(true);
  });

  it('rejects missing assigned doctor', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      assignedDoctor: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects missing registration date', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      registrationDate: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid email when provided', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      email: 'not-an-email',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid emergency phone when provided', () => {
    const result = patientStep1BookingSchema.safeParse({
      ...validStep1,
      emergencyPhone: '123',
    });
    expect(result.success).toBe(false);
  });
});

describe('buildBookingSteps', () => {
  it('shows therapy steps when therapy is selected', () => {
    expect(
      buildBookingSteps(['ct-therapy'], masters).map((s) => s.key),
    ).toEqual(['personal', 'therapy']);
  });

  it('shows category step when category is selected', () => {
    expect(
      buildBookingSteps(['ct-category'], masters).map((s) => s.key),
    ).toEqual(['personal', 'category']);
  });

  it('shows consultation medical step when consultation is selected', () => {
    expect(
      buildBookingSteps(['ct-consultation'], masters).map((s) => s.key),
    ).toEqual(['personal', 'medical']);
  });

  it('shows category and therapy when both are selected', () => {
    expect(
      buildBookingSteps(['ct-category', 'ct-therapy'], masters).map(
        (s) => s.key,
      ),
    ).toEqual(['personal', 'category', 'therapy']);
  });
});

describe('patientStep3Schema', () => {
  it('requires only dosha type and body constitution', () => {
    const result = patientStep3Schema.safeParse({
      doshaType: '550e8400-e29b-41d4-a716-446655440000',
      bodyConstitution: ['Vata'],
    });
    expect(result.success).toBe(true);
  });
});

describe('followUpSchema', () => {
  it('accepts valid follow up data', () => {
    const result = followUpSchema.safeParse({
      patientId: '37944397',
      assignedDoctorId: 'doc-1',
      visitTypeId: 'ct-consultation',
      schedulingOption: 'AFTER_7_DAYS',
      scheduleDate: futureIsoDate,
      scheduleTime: '10:30',
    });
    expect(result.success).toBe(true);
  });

  it('rejects missing doctor', () => {
    const result = followUpSchema.safeParse({
      patientId: '37944397',
      assignedDoctorId: '',
      visitTypeId: 'ct-consultation',
      schedulingOption: 'AFTER_7_DAYS',
      scheduleDate: '2026-10-20',
      scheduleTime: '10:30',
    });
    expect(result.success).toBe(false);
  });
});
