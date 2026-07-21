import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AccountsPage } from './pages/AccountsPage'
import { ActivityPage } from './pages/ActivityPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { PortfolioPage } from './pages/PortfolioPage'
import { SignupPage } from './pages/SignupPage'
import { StrategiesPage } from './pages/StrategiesPage'
import { StrategyTypesPage } from './pages/StrategyTypesPage'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/app" element={<HomePage />} />
        <Route path="/app/portfolio" element={<PortfolioPage />} />
        <Route path="/app/activity" element={<ActivityPage />} />
        <Route path="/app/accounts" element={<AccountsPage />} />
        <Route path="/app/strategy-types" element={<StrategyTypesPage />} />
        <Route
          path="/app/strategy-types/:strategyTypeId/strategies"
          element={<StrategiesPage />}
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  )
}
