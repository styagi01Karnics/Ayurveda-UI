import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMe, getTenant } from '@/lib/api/auth';
import { setAuthSession } from '@/lib/auth';
import { UserMenu } from './UserMenu';

vi.mock('@/lib/api/auth', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth')>(
    '@/lib/api/auth',
  );
  return {
    ...actual,
    getMe: vi.fn(),
    getTenant: vi.fn(),
  };
});

const PHOTO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function renderMenu() {
  return render(
    <MemoryRouter>
      <UserMenu onChangePassword={() => undefined} onLogout={() => undefined} />
    </MemoryRouter>,
  );
}

describe('UserMenu', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(getMe).mockReset();
    vi.mocked(getTenant).mockReset();
    vi.mocked(getMe).mockResolvedValue({
      id: 'user-1',
      email: 'admin@test.com',
      fullName: 'Rajan Singh',
      role: 'ADMIN',
      status: 'ACTIVE',
      doctor: null,
      doctorEmail: '',
    });
    vi.mocked(getTenant).mockResolvedValue({
      id: 'tenant-1',
      tenantCode: 'GAN-DL',
      name: 'Ganesha Ayurveda',
      city: 'New Delhi',
      status: 'ACTIVE',
    });
  });

  it('shows the dummy icon when no profile photo is available', async () => {
    setAuthSession('real-jwt', {
      id: 'user-1',
      fullName: 'Rajan Singh',
      role: 'Admin',
      email: 'admin@test.com',
    });

    renderMenu();

    expect(screen.getByText('Rajan Singh')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Rajan Singh' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(getMe).toHaveBeenCalled();
    });
    expect(screen.queryByRole('img', { name: 'Rajan Singh' })).not.toBeInTheDocument();
  });

  it('shows the stored user profile photo in the header', async () => {
    setAuthSession(
      'real-jwt',
      {
        id: 'user-1',
        fullName: 'Rajan Singh',
        role: 'Admin',
        email: 'admin@test.com',
        photoUrl: PHOTO,
      },
      {
        id: 'tenant-1',
        tenantCode: 'GAN-DL',
        name: 'Ganesha Ayurveda',
        city: 'New Delhi',
        status: 'ACTIVE',
      },
    );
    vi.mocked(getMe).mockResolvedValue({
      id: 'user-1',
      email: 'admin@test.com',
      fullName: 'Rajan Singh',
      role: 'ADMIN',
      status: 'ACTIVE',
      doctor: null,
      doctorEmail: '',
      photoUrl: PHOTO,
    });

    renderMenu();

    expect(await screen.findByRole('img', { name: 'Rajan Singh' })).toHaveAttribute(
      'src',
      PHOTO,
    );
  });

  it('shows the tenant photo from login when the user has no photoUrl', async () => {
    setAuthSession(
      'real-jwt',
      {
        id: 'user-1',
        fullName: 'Rajan Singh',
        role: 'Admin',
        email: 'admin@test.com',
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

    renderMenu();

    expect(await screen.findByRole('img', { name: 'Rajan Singh' })).toHaveAttribute(
      'src',
      PHOTO,
    );
  });

  it('loads the tenant photo from GET /auth/tenant when the session has none', async () => {
    setAuthSession('real-jwt', {
      id: 'user-1',
      fullName: 'Rajan Singh',
      role: 'Admin',
      email: 'admin@test.com',
    });
    vi.mocked(getTenant).mockResolvedValue({
      id: 'tenant-1',
      tenantCode: 'GAN-DL',
      name: 'Ganesha Ayurveda',
      city: 'New Delhi',
      status: 'ACTIVE',
      photoUrl: PHOTO,
    });

    renderMenu();

    expect(await screen.findByRole('img', { name: 'Rajan Singh' })).toHaveAttribute(
      'src',
      PHOTO,
    );
  });

  it('replaces a stale stored photo with the latest tenant photoUrl', async () => {
    const OLD_PHOTO =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    setAuthSession(
      'real-jwt',
      {
        id: 'user-1',
        fullName: 'Rajan Singh',
        role: 'Admin',
        email: 'admin@test.com',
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
    vi.mocked(getTenant).mockResolvedValue({
      id: 'tenant-1',
      tenantCode: 'GAN-DL',
      name: 'Ganesha Ayurveda',
      city: 'New Delhi',
      status: 'ACTIVE',
      photoUrl: PHOTO,
    });

    renderMenu();

    expect(await screen.findByRole('img', { name: 'Rajan Singh' })).toHaveAttribute(
      'src',
      PHOTO,
    );
  });

  it('loads the profile photo from GET /auth/me when the session has none', async () => {
    setAuthSession('real-jwt', {
      id: 'user-1',
      fullName: 'Rajan Singh',
      role: 'Admin',
      email: 'admin@test.com',
    });
    vi.mocked(getMe).mockResolvedValue({
      id: 'user-1',
      email: 'admin@test.com',
      fullName: 'Rajan Singh',
      role: 'ADMIN',
      status: 'ACTIVE',
      doctor: null,
      doctorEmail: '',
      photoUrl: PHOTO,
    });

    renderMenu();

    expect(await screen.findByRole('img', { name: 'Rajan Singh' })).toHaveAttribute(
      'src',
      PHOTO,
    );
  });
});
