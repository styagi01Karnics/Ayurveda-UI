import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { resetPassword } from '@/lib/api/auth';

function renderReset(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<div>Hospital login</div>} />
        <Route path="/forgot-password" element={<div>Forgot hospital password</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    vi.mocked(resetPassword).mockClear();
  });

  it('asks for a new reset when the token is missing', () => {
    renderReset('/reset-password');

    expect(
      screen.getByText(
        'This reset link is missing a token. Request a new password reset.',
      ),
    ).toBeInTheDocument();
  });

  it('submits the token with the new password', async () => {
    const user = userEvent.setup();
    renderReset(
      '/reset-password?token=0a3640e6f1314ac1b27bcccd25e1ce71d9d9c2ee3abb4e789cf4dc906121f7b9',
    );

    await user.type(screen.getByPlaceholderText('New password'), 'Secret@123');
    await user.type(
      screen.getByPlaceholderText('Confirm password'),
      'Secret@123',
    );
    await user.click(screen.getByRole('button', { name: 'Reset password' }));

    await waitFor(() => {
      expect(resetPassword).toHaveBeenCalledWith({
        token:
          '0a3640e6f1314ac1b27bcccd25e1ce71d9d9c2ee3abb4e789cf4dc906121f7b9',
        newPassword: 'Secret@123',
        confirmPassword: 'Secret@123',
      });
    });
    expect(await screen.findByText('Hospital login')).toBeInTheDocument();
  });
});
