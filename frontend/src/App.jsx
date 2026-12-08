// ==========================================
// PROJECT: AI CAREER
// FILE: App.jsx
// PURPOSE: Application routing
// ==========================================

// Import React Router
import { createBrowserRouter, RouterProvider } from 'react-router-dom'

// Import global user context
import { ThemeProvider } from './context/ThemeContext'
import { UserProvider } from './context/UserContext'
import { NotificationProvider } from './context/NotificationContext'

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
import CareerTransitionSetup from './pages/CareerTransitionSetup'
import CareerGrowthSetup from './pages/CareerGrowthSetup'
import CustomRoadmapSetup from './pages/CustomRoadmapSetup'
import RoadmapGenerating from './pages/RoadmapGenerating'
import GeneratedRoadmap from './pages/GeneratedRoadmap'
import MyRoadmaps from './pages/MyRoadmaps'
import MyProgress from './pages/MyProgress'

const router = createBrowserRouter([
  { path: '/roadmap/my-roadmaps', element: <MyRoadmaps /> },
  { path: '/roadmap/my-progress', element: <MyProgress /> },
  { path: '/roadmap/generator/career-growth', element: <CareerGrowthSetup /> },
  { path: '/roadmap/generator/custom-roadmap', element: <CustomRoadmapSetup /> },
  { path: '/roadmap/generator/generating', element: <RoadmapGenerating /> },
  { path: '/roadmap/generated', element: <GeneratedRoadmap /> },
  { path: '/', element: <Home /> },
  { path: '/roadmap/generator/career-path', element: <CareerPathSetup /> },
  { path: '/roadmap/generator/career-transition', element: <CareerTransitionSetup /> },
  { path: '/roadmap/generator', element: <CareerRoadmapGenerator /> },
  { path: '/roadmap', element: <CareerRoadmapHome /> },
  { path: '/dashboard', element: <Dashboard /> },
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
