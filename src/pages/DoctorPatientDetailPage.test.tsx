import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PageActionContext } from '@/app/PageActionContext';
import { ToastProvider } from '@/app/ToastContext';
import {
  createPackage,
  getPackagesByPatientId,
  updatePackage,
} from '@/lib/api/packages';
import { DoctorPatientDetailPage } from '@/pages/DoctorPatientDetailPage';

beforeEach(() => {
  vi.mocked(getPackagesByPatientId).mockResolvedValue([]);
  vi.mocked(createPackage).mockReset();
  vi.mocked(updatePackage).mockReset();
});

function renderPatientDetail() {
  return render(
    <MemoryRouter initialEntries={['/doctors/patient/37944397']}>
      <ToastProvider>
        <PageActionContext.Provider value={{ setHeaderAction: () => {} }}>
          <Routes>
            <Route path="/doctors/patient/:patientId" element={<DoctorPatientDetailPage />} />
          </Routes>
        </PageActionContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('DoctorPatientDetailPage', () => {
  it('renders patient header and tabs', async () => {
    renderPatientDetail();
    expect((await screen.findAllByText('Patient ID')).length).toBeGreaterThan(0);
    expect(screen.getByText('Under Treatment')).toBeInTheDocument();
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByText('Medical Assessment')).toBeInTheDocument();
  });

  it('shows breadcrumbs', () => {
    renderPatientDetail();
    expect(screen.getByRole('navigation')).toHaveTextContent('Doctors');
    expect(screen.getByRole('navigation')).toHaveTextContent('Patient Details');
  });

  it('switches to edit mode', async () => {
    const user = userEvent.setup();
    renderPatientDetail();
    await user.click(await screen.findByLabelText('Edit patient details'));
    expect(screen.getByLabelText('Full Name')).toBeInTheDocument();
  });

  it('advances workflow stepper on next from billing tab', async () => {
    const user = userEvent.setup();
    renderPatientDetail();
    await user.click(await screen.findByRole('button', { name: 'Billing & Membership' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Create Prescription')).toBeInTheDocument();
    expect(screen.getByLabelText('Diagnosis')).toBeInTheDocument();
  });

  it('saves billing through the package API on Save & Continue', async () => {
    vi.mocked(getPackagesByPatientId).mockResolvedValue([
      {
        id: 'patient-pkg-1',
        patientId: '37944397',
        packageMasterId: 'pkg-1',
        packageName: 'Gold Membership',
        validity: '2026-12-31',
        status: 'COMPLETED',
        discountApplied: 0,
      },
    ]);
    vi.mocked(updatePackage).mockResolvedValue({
      id: 'patient-pkg-1',
      patientId: '37944397',
      packageMasterId: 'pkg-1',
      packageName: 'Gold Membership',
      validity: '2026-12-31',
      status: 'COMPLETED',
      discountApplied: 0,
    });

    const user = userEvent.setup();
    renderPatientDetail();
    await user.click(await screen.findByRole('button', { name: 'Billing & Membership' }));
    await user.click(screen.getByLabelText('Edit patient details'));
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => {
      expect(updatePackage).toHaveBeenCalledTimes(1);
    });
    expect(createPackage).not.toHaveBeenCalled();
    expect(screen.getByText('Create Prescription')).toBeInTheDocument();
  });
});
