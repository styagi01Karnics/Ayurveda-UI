import { describe, expect, it } from 'vitest';
import { notificationQueryForRole } from '@/lib/notificationAudience';

describe('notificationQueryForRole', () => {
  it('sends the doctor id as userId for a doctor', () => {
    expect(
      notificationQueryForRole({
        isDoctor: true,
        isAdmin: false,
        userId: '88fa642f-f768-4a20-9fde-efc104b37a2d',
        doctorId: 'doc-shweta',
        userCode: 'TestDoctor01',
      }),
    ).toEqual({
      userId: 'doc-shweta',
      userCode: 'TestDoctor01',
    });
  });

  it('sends roleId ADMIN for an admin', () => {
    expect(
      notificationQueryForRole({
        isDoctor: false,
        isAdmin: true,
        userId: 'admin-user',
        userCode: 'Admin01',
      }),
    ).toEqual({ roleId: 'ADMIN' });
  });

  it('keeps the login user id for other roles', () => {
    expect(
      notificationQueryForRole({
        isDoctor: false,
        isAdmin: false,
        userId: 'rec-user',
        userCode: 'Desk01',
      }),
    ).toEqual({
      userId: 'rec-user',
      userCode: 'Desk01',
    });
  });
});
