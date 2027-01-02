import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { RegisterPage } from './pages/RegisterPage';
import { ConfirmRegistrationPage } from './pages/ConfirmRegistrationPage';
import { PaymentPage } from './pages/PaymentPage';
import { PaymentConfirmPage } from './pages/PaymentConfirmPage';
import { QrGeneratorPage } from './pages/QrGeneratorPage';
import { PrintIdentificationPage } from './pages/PrintIdentificationPage';
import { DriverIdPage } from './pages/DriverIdPage';
import { VerifyPage } from './pages/VerifyPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import type { RegistrationDraft } from './types';

export function App() {
  const [draft, setDraft] = useState<RegistrationDraft | null>(null);

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/register"
              element={<RegisterPage draft={draft} onSaveDraft={setDraft} />}
            />
            <Route
              path="/register/confirm"
              element={
                <ConfirmRegistrationPage
                  draft={draft}
                  onClearDraft={() => setDraft(null)}
                />
              }
            />
            <Route path="/payment/:ref" element={<PaymentPage />} />
            <Route path="/payment/confirm/:ref" element={<PaymentConfirmPage />} />
            <Route path="/qr" element={<QrGeneratorPage />} />
            <Route path="/qr/:ref" element={<QrGeneratorPage />} />
            <Route path="/print/:ref" element={<PrintIdentificationPage />} />
            <Route path="/driver-id" element={<DriverIdPage />} />
            <Route path="/driver-id/:code" element={<DriverIdPage />} />
            <Route path="/verify" element={<VerifyPage />} />
            <Route path="/scan" element={<Navigate to="/verify" replace />} />
            <Route path="/dashboard" element={<UserDashboardPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
