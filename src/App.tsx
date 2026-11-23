import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { RequireAuth } from './components/RequireAuth'
import { AccountsPage } from './pages/AccountsPage'
import { ActivityPage } from './pages/ActivityPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { HomePage } from './pages/HomePage'
import { InvestorsPage } from './pages/InvestorsPage'
import { InvestorDetailPage } from './pages/InvestorDetailPage'
import { LoginPage } from './pages/LoginPage'
import { PortfolioPage } from './pages/PortfolioPage'
import { SignupPage } from './pages/SignupPage'
import { StrategiesPage } from './pages/StrategiesPage'
import { StrategyTypesPage } from './pages/StrategyTypesPage'
// import { VerifyEmailPage } from './pages/VerifyEmailPage'

import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from '@/components/ui/sidebar'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/app" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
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
          path="/app/portfolio"
          element={
            <RequireAuth>
              <PortfolioPage />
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
          path="/app/documents"
          element={
            <RequireAuth>
              <DocumentsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/activity"
          element={
            <RequireAuth>
              <ActivityPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/accounts"
          element={
            <RequireAuth>
              <AccountsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/strategy-types"
          element={
            <RequireAuth>
              <StrategyTypesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/app/strategy-types/:strategyTypeId/strategies"
          element={
            <RequireAuth>
              <StrategiesPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  )
}
