import { useEffect, useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { Layout } from './components/Layout'
import { useSettings } from './lib/settings'
import { applyTheme } from './lib/theme'
import { HomePage } from './pages/HomePage'
import { PaymentsPage } from './pages/PaymentsPage'
import { ReportPage } from './pages/ReportPage'
import { SettingsPage } from './pages/SettingsPage'
import { UnitFormPage } from './pages/UnitFormPage'
import { UnitPage } from './pages/UnitPage'
import { WaterPage } from './pages/WaterPage'

/** A new page opens at its top. Going back is left alone, so the browser can restore the old position. */
function useScrollToTop() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0)
  }, [pathname, type])
}

export default function App() {
  useScrollToTop()
  const { theme, look } = useSettings()
  useEffect(applyTheme, [theme, look])
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/unit/new" element={<UnitFormPage key="new" />} />
        <Route path="/unit/:unitId" element={<UnitPage />} />
        <Route path="/unit/:unitId/edit" element={<UnitFormPage key="edit" />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/water" element={<WaterPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
