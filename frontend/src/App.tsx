import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/ToastProvider'
import AskPage from './pages/AskPage'
import DocumentPage from './pages/DocumentPage'
import HowItWorksPage from './pages/HowItWorksPage'
import LibraryPage from './pages/LibraryPage'
import NotFound from './pages/NotFound'
import UnansweredPage from './pages/UnansweredPage'

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<AskPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/library/:docId" element={<DocumentPage />} />
            <Route path="/unanswered" element={<UnansweredPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AppShell>
      </ToastProvider>
    </BrowserRouter>
  )
}
