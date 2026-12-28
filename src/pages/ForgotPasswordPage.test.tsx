import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { forgotPassword } from '@/lib/api/auth';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return actual;
});

function renderForgot(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/platform/forgot-password" element={<ForgotPasswordPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.mocked(forgotPassword).mockClear();
  });

  it('asks hospital users for clinic location and Gmail', async () => {
    renderForgot('/forgot-password');

    expect(screen.getByText('Forgot password')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Enter your Gmail address'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Location')).toBeInTheDocument();
    });
  });

  it('asks Super Admin for Gmail only', () => {
    renderForgot('/platform/forgot-password');

    expect(screen.getByText('KARNICS TECHNOLOGY')).toBeInTheDocument();
    expect(screen.queryByText('Location')).not.toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Enter your Gmail address'),
    ).toBeInTheDocument();
  });

  it('sends tenantCode and Gmail for hospital forgot password', async () => {
    const user = userEvent.setup();
    vi.mocked(forgotPassword).mockResolvedValueOnce({
      message: 'Reset token generated',
    });
    renderForgot('/forgot-password');

    await waitFor(() => {
      expect(screen.getByText('Location')).toBeInTheDocument();
    });
    await user.type(
      screen.getByPlaceholderText('Enter your Gmail address'),
      'admin@gmail.com',
    );
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    await waitFor(() => {
      expect(forgotPassword).toHaveBeenCalledWith({
        tenantCode: 'GAN-DL',
        usernameOrEmail: 'admin@gmail.com',
      });
    });
    expect(
      await screen.findByText('Reset token generated'),
    ).toBeInTheDocument();
  });

  it('sends Gmail only for Super Admin forgot password', async () => {
    const user = userEvent.setup();
    vi.mocked(forgotPassword).mockResolvedValueOnce({
      message: 'Reset token generated',
    });
    renderForgot('/platform/forgot-password');

    await user.type(
      screen.getByPlaceholderText('Enter your Gmail address'),
      'platform@gmail.com',
    );
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    await waitFor(() => {
      expect(forgotPassword).toHaveBeenCalledWith({
        usernameOrEmail: 'platform@gmail.com',
      });
    });
  });

  it('asks the user to open the emailed reset link', async () => {
    const user = userEvent.setup();
    vi.mocked(forgotPassword).mockResolvedValueOnce({
      message: 'If an account exists, a password reset email has been sent.',
      resetToken: 'reset-token-1',
      expiresAt: '2026-12-28T09:47:05.473Z',
    });
    renderForgot('/forgot-password');

    await waitFor(() => {
      expect(screen.getByText('Location')).toBeInTheDocument();
    });
    await user.type(
      screen.getByPlaceholderText('Enter your Gmail address'),
      'admin@gmail.com',
    );
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(
      await screen.findByText(
        'If an account exists, a password reset email has been sent.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Forgot password')).toBeInTheDocument();
  });
});
