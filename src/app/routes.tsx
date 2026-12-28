import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  ProtectedRoute,
  PublicRoute,
  SuperAdminRoute,
} from './ProtectedRoute';
import { AppointmentsPage } from '@/pages/AppointmentsPage';
import { BootstrapSuperAdminPage } from '@/pages/BootstrapSuperAdminPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { DoctorPatientDetailPage } from '@/pages/DoctorPatientDetailPage';
import { DoctorsPage } from '@/pages/DoctorsPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LoginPage } from '@/pages/LoginPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { MyProfilePage } from '@/pages/MyProfilePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PatientDetailPage } from '@/pages/PatientDetailPage';
import { PatientsPage } from '@/pages/PatientsPage';
import { BannerPage } from '@/pages/BannerPage';
import { CommunicationsPage } from '@/pages/CommunicationsPage';
import { BillingPage } from '@/pages/BillingPage';
import { GenerateInvoicePage } from '@/pages/GenerateInvoicePage';
import { ActivityLogsPage } from '@/pages/ActivityLogsPage';
import { MedicinesPage } from '@/pages/MedicinesPage';
import { PlatformHospitalsPage } from '@/pages/PlatformHospitalsPage';
import { SalesPage } from '@/pages/SalesPage';
import { TreatmentPatientDetailPage } from '@/pages/TreatmentPatientDetailPage';
import { TreatmentsPage } from '@/pages/TreatmentsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SignupPage } from '@/pages/SignupPage';
import { SystemPreferenceTab } from '@/components/settings/SystemPreferenceTab';

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/platform/login" element={<LoginPage />} />
          <Route
            path="/platform/bootstrap"
            element={<BootstrapSuperAdminPage />}
          />
          <Route path="/signup" element={<SignupPage />} />
        </Route>

        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route
          path="/platform/forgot-password"
          element={<ForgotPasswordPage />}
        />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/platform/reset-password"
          element={<ResetPasswordPage />}
        />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/patients/:patientId" element={<PatientDetailPage />} />
            <Route path="/doctors" element={<DoctorsPage />} />
            <Route
              path="/doctors/patient/:patientId"
              element={<DoctorPatientDetailPage />}
            />
            <Route path="/appointments" element={<AppointmentsPage />} />
            <Route path="/profile" element={<MyProfilePage />} />
            <Route path="/setting" element={<SystemPreferenceTab />} />
            <Route path="/treatments" element={<TreatmentsPage />} />

            <Route
              path="/treatments/patient/:patientId"
              element={<TreatmentPatientDetailPage />}
            />
            <Route path="/medicines" element={<MedicinesPage />} />
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/activity-logs" element={<ActivityLogsPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/billing/generate" element={<GenerateInvoicePage />} />
            <Route path="/banners" element={<BannerPage />} />
            <Route path="/communications" element={<CommunicationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            <Route element={<SuperAdminRoute />}>
              <Route
                path="/platform/clinics"
                element={<PlatformHospitalsPage />}
              />
              <Route
                path="/platform/hospitals"
                element={<Navigate to="/platform/clinics" replace />}
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
