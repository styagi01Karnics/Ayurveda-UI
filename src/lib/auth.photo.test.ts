import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getProfilePhotoUrl,
  getStoredUser,
  mapAuthTokenToSession,
  setAuthSession,
  syncSessionPhotos,
} from '@/lib/auth';
import type { AuthTokenResponse } from '@/lib/api/auth';

const PHOTO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('login tenant photoUrl', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('maps tenant.photoUrl onto the session when the user has no photo', () => {
    const response = {
      accessToken: 'real-jwt',
      tokenType: 'Bearer',
      expiresInMs: 86400000,
      user: {
        id: 'user-1',
        email: 'rajan@gmail.com',
        fullName: 'Rajan Singh',
        role: 'ADMIN',
        status: 'ACTIVE',
        doctor: null,
        doctorEmail: '',
      },
      tenant: {
        id: 'tenant-1',
        tenantCode: 'GAN-DL',
        name: 'Ganesha Ayurveda',
        city: 'New Delhi',
        status: 'ACTIVE',
        photoUrl: PHOTO,
      },
    } as AuthTokenResponse;

    const session = mapAuthTokenToSession(response);
    expect(session.user.photoUrl).toBeUndefined();
    expect(session.tenant?.photoUrl).toBe(PHOTO);

    setAuthSession(session.token, session.user, session.tenant);
    expect(getProfilePhotoUrl()).toBe(PHOTO);
  });

  it('replaces a previously copied tenant photo with the latest GET /auth/tenant photoUrl', () => {
    const OLD_PHOTO =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    setAuthSession(
      'real-jwt',
      {
        id: 'user-1',
        fullName: 'Rajan Singh',
        role: 'Admin',
        email: 'rajan@gmail.com',
        photoUrl: OLD_PHOTO,
      },
      {
        id: 'tenant-1',
        tenantCode: 'GAN-DL',
        name: 'Ganesha Ayurveda',
        city: 'New Delhi',
        status: 'ACTIVE',
        photoUrl: OLD_PHOTO,
      },
    );

    const nextPhoto = syncSessionPhotos({
      userPhoto: undefined,
      tenant: {
        id: 'tenant-1',
        tenantCode: 'GAN-DL',
        name: 'Ganesha Ayurveda',
        city: 'New Delhi',
        status: 'ACTIVE',
        photoUrl: PHOTO,
      },
    });

    expect(nextPhoto).toBe(PHOTO);
    expect(getProfilePhotoUrl()).toBe(PHOTO);
    expect(getStoredUser()?.photoUrl).toBeUndefined();
  });

  it('keeps the tenant photo available when localStorage cannot store the image', () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (String(value).includes(PHOTO)) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    });

    setAuthSession(
      'real-jwt',
      {
        id: 'user-1',
        fullName: 'Rajan Singh',
        role: 'Admin',
        email: 'rajan@gmail.com',
        photoUrl: PHOTO,
      },
      {
        id: 'tenant-1',
        tenantCode: 'GAN-DL',
        name: 'Ganesha Ayurveda',
        city: 'New Delhi',
        status: 'ACTIVE',
        photoUrl: PHOTO,
      },
    );

    expect(getProfilePhotoUrl()).toBe(PHOTO);
    expect(localStorage.getItem('ganesha_auth_token')).toBe('real-jwt');
  });
});
