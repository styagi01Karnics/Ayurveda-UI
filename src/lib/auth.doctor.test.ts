import { describe, expect, it } from 'vitest';
import { isDoctorLogin, mapUserResponseToAuthUser } from '@/lib/auth';

describe('doctor login mapping', () => {
  it('detects a doctor from tenant role name', () => {
    expect(
      isDoctorLogin({
        fullName: 'Dr. Shweta Arya',
        role: 'Doctor',
        email: 'doctor@example.com',
        apiRole: 'USER',
        tenantRoleName: 'Doctor',
      }),
    ).toBe(true);
  });

  it('does not treat a receptionist as a doctor', () => {
    expect(
      isDoctorLogin({
        fullName: 'Front Desk',
        role: 'Receptionist',
        email: 'desk@example.com',
        apiRole: 'RECEPTIONIST',
        tenantRoleName: 'Receptionist',
      }),
    ).toBe(false);
  });

  it('keeps the login doctor id on the stored user', () => {
    const user = mapUserResponseToAuthUser({
      doctor: { id: 'doc-1' },
      doctorEmail: 'doctor@example.com',
      id: 'user-doc',
      email: 'doctor@example.com',
      fullName: 'Dr. Shweta Arya',
      role: 'DOCTOR',
      status: 'ACTIVE',
      doctorId: 'doc-1',
      userCode: 'DOC-1',
    });
    expect(user.doctorId).toBe('doc-1');
  });
});
