import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { RequireAuth } from './components/RequireAuth'
import { AdminPage } from './pages/AdminPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { HomePage } from './pages/HomePage'
import { InvestorsPage } from './pages/InvestorsPage'
import { LabelsPage } from './pages/LabelsPage'
import { UploadActivityPage } from './pages/UploadActivityPage'
import { InvestorDetailPage } from './pages/InvestorDetailPage'
import { PromptsPage } from './pages/PromptsPage'
import { AiModelPage } from './pages/AiModelPage'
import { PendingApprovalPage } from './pages/PendingApprovalPage'
import { LoginPage } from './pages/LoginPage'
import { SignupPage } from './pages/SignupPage'
// import { VerifyEmailPage } from './pages/VerifyEmailPage'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/app" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/pending" element={<PendingApprovalPage />} />
        {/* <Route path="/verify-email" element={<VerifyEmailPage />} /> */}
        <Route
          path="/app"
          element={
            <RequireAuth>
              <HomePage />
            </RequireAuth>
          }
        />

        <Route
          path="/app/users"
          element={
            <RequireAuth>
              <InvestorsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/users/:id"
          element={
            <RequireAuth>
              <InvestorDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/labels"
          element={
            <RequireAuth>
              <LabelsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/admin/uploads"
          element={
            <RequireAuth>
              <UploadActivityPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/documents"
          element={
            <RequireAuth>
              <DocumentsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/prompts"
          element={
            <RequireAuth>
              <PromptsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/ai-model"
          element={
            <RequireAuth>
              <AiModelPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/admin"
          element={
            <RequireAuth>
              <AdminPage />
            </RequireAuth>
          }
        />
        <Route path="*"element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  )
}
