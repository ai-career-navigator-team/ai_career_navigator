// ==========================================
// PROJECT: AI CAREER
// FILE: App.jsx
// PURPOSE: Application routing
// ==========================================

// Import React Router
import { createBrowserRouter, RouterProvider } from 'react-router-dom'

// Import global user context
import { UserProvider } from './context/UserContext'
import { NotificationProvider } from './context/NotificationContext'
import { ThemeProvider } from './context/ThemeContext'

// Import application pages
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import About from './pages/About'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import Settings from './pages/Settings'

import AIAssistant from './pages/AIAssistant'
import CareerRoadmapHome from './pages/CareerRoadmapHome'
import CareerRoadmapGenerator from './pages/CareerRoadmapGenerator'
import CareerPathSetup from './pages/CareerPathSetup'

import CareerMatchHome from './features/career-match/CareerMatchHome'
import MyMatchesPage from './features/career-match/my-matches/MyMatchesPage'

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/roadmap/generator/career-path', element: <CareerPathSetup /> },
  { path: '/roadmap/generator', element: <CareerRoadmapGenerator /> },
  { path: '/roadmap', element: <CareerRoadmapHome /> },
  { path: '/dashboard', element: <Dashboard /> },
  { path: '/career-match', element: <CareerMatchHome /> },
  { path: '/career-match/my-matches', element: <MyMatchesPage /> },
  {
    path: '/profile',
    lazy: async () => ({ Component: (await import('./pages/MyProfile')).default }),
    hydrateFallbackElement: <p role="status">Loading profile…</p>
  },
  { path: '/about', element: <About /> },
  { path: '/signin', element: <SignIn /> },
  { path: '/signup', element: <SignUp /> },
  { path: '/settings', element: <Settings /> },
  { path: '/ai-assistant', element: <AIAssistant /> },
  {
    path: '/resume',
    lazy: async () => ({ Component: (await import('./pages/CVBuilder')).default }),
    hydrateFallbackElement: <p role="status">Loading CV Builder…</p>
  },
  {
    path: '/learning-hub',
    lazy: async () => ({ Component: (await import('./features/learning-hub/LearningHubHome')).default }),
    hydrateFallbackElement: <p role="status">Loading Learning Hub…</p>
  },
  {
    path: '/job-finder',
    lazy: async () => ({
      Component: (await import('./components/opportunity-hub/OpportunityHubHome')).default
    }),
    hydrateFallbackElement: <p role="status">Loading Job and Internship Hub…</p>
  },
  {
    path: '/job-finder/:destination',
    lazy: async () => ({
      Component: (await import('./components/opportunity-hub/OpportunityHubDestination')).default
    }),
    hydrateFallbackElement: <p role="status">Loading Job and Internship Hub…</p>
  },
  { path: '*', element: null }
])

function App() {
  return (
    <ThemeProvider>
      <UserProvider>
        <NotificationProvider>
          <RouterProvider router={router} />
        </NotificationProvider>
      </UserProvider>
    </ThemeProvider>
  )
}

export default App
