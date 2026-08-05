import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import TopBar from './components/layout/TopBar'
import DashboardPage from './pages/DashboardPage'
import MapsDataPage from './pages/MapsDataPage'
import MailboxesPage from './pages/MailboxesPage'
import TemplatesPage from './pages/TemplatesPage'
import CampaignsPage from './pages/CampaignsPage'
import CampaignReportPage from './pages/CampaignReportPage'
import BusinessProfilePage from './pages/BusinessProfilePage'
import SettingsPage from './pages/SettingsPage'
import { Toaster } from 'sonner'

import { ThemeProvider } from './components/ThemeProvider'

export default function App() {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <ThemeProvider defaultTheme="dark" storageKey="zeronix-theme">
      <Toaster richColors position="bottom-right" />
      <BrowserRouter>
      <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
        <div className="flex flex-1 flex-col overflow-hidden">
          <TopBar />
          <main className="flex-1 overflow-y-auto overflow-x-hidden bg-background">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/maps" element={<MapsDataPage />} />
              <Route path="/mailboxes" element={<MailboxesPage />} />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="/campaigns" element={<CampaignsPage />} />
              <Route path="/campaigns/:id" element={<CampaignReportPage />} />
              <Route path="/business" element={<BusinessProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>
      </div>
      </BrowserRouter>
    </ThemeProvider>
  )
}
