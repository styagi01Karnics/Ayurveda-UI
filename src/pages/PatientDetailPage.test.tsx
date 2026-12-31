import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/app/ToastContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { getAppointmentsByPatientId } from '@/lib/api/appointments';
import {
  fetchDocumentFile,
  getDocumentsByPatientId,
} from '@/lib/api/documents';
import { PatientDetailPage } from '@/pages/PatientDetailPage';

function renderDetail(patientId = '37944397') {
  return render(
    <MemoryRouter initialEntries={[`/patients/${patientId}`]}>
      <ToastProvider>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route path="/patients/:patientId" element={<PatientDetailPage />} />
          </Route>
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(getDocumentsByPatientId).mockResolvedValue([]);
});

describe('PatientDetailPage', () => {
  it('renders patient header and personal info tab', async () => {
    renderDetail();
    expect(await screen.findByText('Patient Details')).toBeInTheDocument();
    expect(screen.getByText('Khushi Shroff')).toBeInTheDocument();
    expect(screen.getByText('Basic Information')).toBeInTheDocument();
    expect(screen.getByText('City / State')).toBeInTheDocument();
    expect(screen.getByText('Ahmedabad / Gujrat')).toBeInTheDocument();
    expect(screen.getByText('Address')).toBeInTheDocument();
  });

  it('switches to medical assessment tab and loads API data', async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText('Khushi Shroff');
    await user.click(screen.getByText('Medical Assessment'));
    expect(screen.getByText('Ayurvedic Assessment')).toBeInTheDocument();
    expect(screen.getByText('Physical Examination')).toBeInTheDocument();
    expect(await screen.findByText('Lean, Dry Skin')).toBeInTheDocument();
    expect(screen.getByText('Systemic Examination')).toBeInTheDocument();
    expect(screen.getByText('Treatment Plan')).toBeInTheDocument();
  });

  it('switches to treatment tab', async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText('Khushi Shroff');
    await user.click(screen.getByText('Treatment & Follow Up'));
    expect(screen.getByText('Active Treatment Plan')).toBeInTheDocument();
  });

  it('opens appointment details when View is clicked', async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText('Khushi Shroff');
    await user.click(screen.getByText('Treatment & Follow Up'));
    expect(screen.getByText('Appointment History')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'View' })[0]);
    expect(await screen.findByRole('dialog', { name: 'Appointment details' })).toBeInTheDocument();
    expect(await screen.findByText("Today's Event")).toBeInTheDocument();
    expect(screen.getByText(/Khushi Shroff/)).toBeInTheDocument();
  });

  it('switches to billing tab', async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText('Khushi Shroff');
    await user.click(screen.getByText('Billing & Membership'));
    expect(screen.getByText('Billing Details')).toBeInTheDocument();
  });

  it('shows consultation type names instead of object values on billing', async () => {
    vi.mocked(getAppointmentsByPatientId).mockResolvedValueOnce([
      {
        id: 'ap-1',
        patientId: '37944397',
        patientName: 'Khushi Shroff',
        doctorName: 'Dr. Shweta Arya',
        assignedDoctorId: 'doc-1',
        consultationTypes: [{ id: 'ct-consultation', name: 'CONSULTATION' }],
        registrationDate: '2026-10-10',
        status: 'Scheduled',
      },
    ]);
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText('Khushi Shroff');
    await user.click(screen.getByText('Billing & Membership'));
    expect(screen.getByText('Billing Details')).toBeInTheDocument();
    expect(screen.getByText('Consultation')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.queryByText('[object Object]')).not.toBeInTheDocument();
  });

  it('shows preview and download actions for uploaded reports', async () => {
    vi.mocked(getDocumentsByPatientId).mockResolvedValue([
      {
        id: 'daf77856-4468-41da-b402-755ad239ec89',
        patientId: '37944397',
        documentType: 'PAST_MEDICAL_REPORT',
        fileName: 'Relieving Letter 9YT_ Vishwa Mohan.pdf',
        fileType: 'application/pdf',
        fileSize: 156884,
        downloadUrl:
          '/api/v1/documents/daf77856-4468-41da-b402-755ad239ec89/download',
      },
    ]);

    const user = userEvent.setup();
    renderDetail();
    await screen.findByText('Khushi Shroff');
    await user.click(screen.getByText('Medical Assessment'));
    expect(
      await screen.findByText('Relieving Letter 9YT_ Vishwa Mohan.pdf'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Preview Relieving Letter 9YT_ Vishwa Mohan.pdf',
      }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: 'Download Relieving Letter 9YT_ Vishwa Mohan.pdf',
      }),
    );
    expect(fetchDocumentFile).toHaveBeenCalledWith(
      '/api/v1/documents/daf77856-4468-41da-b402-755ad239ec89/download',
    );
  });
});
