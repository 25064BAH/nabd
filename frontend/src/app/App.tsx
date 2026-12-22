import type { ReactElement } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { HomePage } from '../modules/auth/HomePage';
import { LoginPage } from '../modules/auth/LoginPage';
import { ForgotPasswordPage } from '../modules/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../modules/auth/ResetPasswordPage';

import { Layout } from '../components/Layout';

import { DashboardPage } from '../modules/dashboard/DashboardPage';
import { PatientsPage } from '../modules/patients/PatientsPage';
import { PatientDetailPage } from '../modules/patients/PatientDetailPage';
import { ConsultationsPage } from '../modules/consultations/ConsultationsPage';
import { PrescriptionsPage } from '../modules/prescriptions/PrescriptionsPage';
import { PharmacyPage } from '../modules/pharmacy/PharmacyPage';
import { InventoryPage } from '../modules/inventory/InventoryPage';
import { ReportsPage } from '../modules/reports/ReportsPage';
import { NotificationsPage } from '../modules/notifications/NotificationsPage';
import { AdminPage } from '../modules/admin/AdminPage';
import { DepartmentsPage } from '../modules/departments/DepartmentsPage';

import { currentUser, hasPermission } from '../services/auth';

function Protected({
  children,
  perm,
}: {
  children: ReactElement;
  perm?: string;
}): ReactElement {
  const user = currentUser();
  if (!user) return <Navigate to="/login" replace />;
  if (perm && !hasPermission(perm)) return <Navigate to="/dashboard" replace />;
  return children;
}

export function App(): ReactElement {
  return (
    <BrowserRouter>
      <Routes>
        {/* Routes publiques */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Routes protégées — toutes enveloppées par <Layout> (header + NavFab) */}
        <Route
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />

          <Route
            path="/patients"
            element={
              <Protected perm="patients.read">
                <PatientsPage />
              </Protected>
            }
          />
          <Route
            path="/patients/:id"
            element={
              <Protected perm="patients.read">
                <PatientDetailPage />
              </Protected>
            }
          />

          <Route
            path="/consultations"
            element={
              <Protected perm="consultations.read">
                <ConsultationsPage />
              </Protected>
            }
          />

          <Route
            path="/prescriptions"
            element={
              <Protected perm="prescriptions.read">
                <PrescriptionsPage />
              </Protected>
            }
          />

          <Route
            path="/pharmacy"
            element={
              <Protected perm="pharmacy.read">
                <PharmacyPage />
              </Protected>
            }
          />

          <Route
            path="/inventory"
            element={
              <Protected perm="pharmacy.read">
                <InventoryPage />
              </Protected>
            }
          />

          <Route
            path="/reports"
            element={
              <Protected perm="reports.view">
                <ReportsPage />
              </Protected>
            }
          />

          <Route path="/notifications" element={<NotificationsPage />} />

          <Route
            path="/admin"
            element={
              <Protected perm="admin.manage">
                <AdminPage />
              </Protected>
            }
          />

          <Route
            path="/departments"
            element={
              <Protected perm="departments.manage">
                <DepartmentsPage />
              </Protected>
            }
          />

          <Route
            path="/staff"
            element={
              <Protected perm="admin.manage">
                <AdminPage />
              </Protected>
            }
          />
        </Route>

        {/* Route inconnue → accueil */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}