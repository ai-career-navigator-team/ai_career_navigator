// ==========================================
// PROJECT: AI CAREER
// FILE: App.jsx
// PURPOSE: Application routing
// ==========================================

// Import React Router
import { createBrowserRouter, replace, RouterProvider } from 'react-router-dom'

// Import global user context
import { UserProvider } from './context/UserContext'
import { NotificationProvider } from './context/NotificationContext'
import { ThemeProvider } from './context/ThemeContext'

// Import application pages
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import MySkills from './pages/MySkills'
import SkillComparison from './pages/SkillComparison'
import SkillComparisonSelection from './pages/SkillComparisonSelection'
import SkillComparisonTypes from './pages/SkillComparisonTypes'
import MySkillProfile from './pages/MySkillProfile'
import SkillAssessment from './pages/SkillAssessment'
import SkillAssessmentHistory from './pages/SkillAssessmentHistory'
import SkillAssessmentInstructions from './pages/SkillAssessmentInstructions'
import SkillAssessmentLayout from './pages/SkillAssessmentLayout'
import SkillAssessmentSession, { SkillAssessmentSessionPreview } from './pages/SkillAssessmentSession'
import SkillAssessmentRetake from './pages/SkillAssessmentRetake'
import SkillAssessmentResults from './pages/SkillAssessmentResults'
import SkillAssessmentSetup from './pages/SkillAssessmentSetup'
import { assessmentHistorySegment, assessmentInstructionsSegment, assessmentPreviewSegment, assessmentResultsSegment, assessmentRetakeSegment, assessmentSessionSegment, assessmentSetupSegment, mySkillsSections, skillAssessmentSegment, skillComparisonSelectionPath, skillComparisonTypesPath, skillProfilePath } from './components/my-skills/mySkillsSections'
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

import CareerTransitionSetup from './pages/CareerTransitionSetup'
import CareerGrowthSetup from './pages/CareerGrowthSetup'
import CustomRoadmapSetup from './pages/CustomRoadmapSetup'
import RoadmapGenerating from './pages/RoadmapGenerating'
import GeneratedRoadmap from './pages/GeneratedRoadmap'

const router = createBrowserRouter([
  { path: '/roadmap/generator/career-transition', element: <CareerTransitionSetup /> },
  { path: '/roadmap/generator/career-growth', element: <CareerGrowthSetup /> },
  { path: '/roadmap/generator/custom-roadmap', element: <CustomRoadmapSetup /> },
  { path: '/roadmap/generator/generating', element: <RoadmapGenerating /> },
  { path: '/roadmap/generated', element: <GeneratedRoadmap /> },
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
  { path: '/my-skills', element: <MySkills /> },
  {
    path: skillComparisonTypesPath,
    element: <SkillComparisonTypes />,
  },
  { path: skillComparisonSelectionPath, element: <SkillComparisonSelection /> },
  {
    path: skillProfilePath,
    children: [
      { index: true, element: <MySkillProfile /> },
      {
        path: skillAssessmentSegment,
        element: <SkillAssessmentLayout />,
        children: [
          { index: true, element: <SkillAssessment /> },
          { path: assessmentSetupSegment, element: <SkillAssessmentSetup /> },
          { path: assessmentInstructionsSegment, element: <SkillAssessmentInstructions /> },
          { path: assessmentSessionSegment, element: <SkillAssessmentSession /> },
          { path: assessmentPreviewSegment, element: <SkillAssessmentSessionPreview /> },
          { path: assessmentResultsSegment, element: <SkillAssessmentResults /> },
          { path: assessmentHistorySegment, element: <SkillAssessmentHistory /> },
          { path: assessmentRetakeSegment, element: <SkillAssessmentRetake /> },
        ],
      },
    ],
  },
  ...mySkillsSections.filter(section => section.path !== skillProfilePath).map(section => ({
    path: section.path,
    element: section.path === '/my-skills/comparison'
      ? <SkillComparison />
      : <MySkills section={section} />,
  })),
  { path: '/about', element: <About /> },
  { path: '/signin', element: <SignIn /> },
  { path: '/signup', element: <SignUp /> },
  { path: '/settings', element: <Settings /> },
  { path: '/ai-assistant', element: <AIAssistant /> },
  {
    path: '/interview-simulator',
    lazy: async () => ({ Component: (await import('./pages/InterviewSimulator')).default }),
    hydrateFallbackElement: <p role="status">Loading Interview Simulator…</p>
  },
  {
    path: '/interview-simulator/technical',
    lazy: async () => ({ Component: (await import('./pages/TechnicalInterviewSetup')).default }),
    hydrateFallbackElement: <p role="status">Loading Technical Interview setup…</p>
  },
  {
    path: '/interview-simulator/behavioral',
    lazy: async () => ({ Component: (await import('./pages/BehavioralInterviewSetup')).default }),
    hydrateFallbackElement: <p role="status">Loading Behavioral Interview setup…</p>
  },
  {
    path: '/interview-simulator/general',
    lazy: async () => ({ Component: (await import('./pages/GeneralInterviewSetup')).default }),
    hydrateFallbackElement: <p role="status">Loading General Interview setup…</p>
  },
  {
    path: '/interview-simulator/custom',
    lazy: async () => ({ Component: (await import('./pages/CustomInterviewSetup')).default }),
    hydrateFallbackElement: <p role="status">Loading Custom Interview setup…</p>
  },
  {
    path: '/interview-simulator/session',
    lazy: async () => ({ Component: (await import('./pages/InterviewSession')).default }),
    hydrateFallbackElement: <p role="status">Loading interview session…</p>
  },
  {
    path: '/interview-simulator/history',
    lazy: async () => ({ Component: (await import('./pages/InterviewHistory')).default }),
    hydrateFallbackElement: <p role="status">Loading interview history…</p>
  },
  {
    path: '/interview-simulator/progress',
    lazy: async () => ({ Component: (await import('./pages/InterviewProgress')).default }),
    hydrateFallbackElement: <p role="status">Loading Progress &amp; Performance…</p>
  },
  {
    path: '/interview-simulator/results/:sessionId',
    lazy: async () => ({ Component: (await import('./pages/InterviewResults')).default }),
    hydrateFallbackElement: <p role="status">Loading interview results…</p>
  },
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
    path: '/learning-hub/my-book',
    lazy: async () => ({ Component: (await import('./features/learning-hub/MyBook')).default }),
    hydrateFallbackElement: <p role="status">Loading My Book…</p>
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
  {
    path: '/career-test',
    lazy: async () => ({ Component: (await import('./pages/CareerTest')).default }),
    hydrateFallbackElement: <p role="status">Loading Career Test…</p>,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./components/career-test/home/CareerTestHome')).default })
      },
      {
        path: 'assessment',
        lazy: async () => ({ Component: (await import('./components/career-test/assessment/AssessmentLayout')).default }),
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import('./components/career-test/assessment/Assessment')).default })
          },
          {
            path: 'completed/:sessionId',
            handle: { assessmentBreadcrumb: 'Completed' },
            lazy: async () => ({ Component: (await import('./components/career-test/assessment/AssessmentCompletion')).default })
          },
          {
            path: 'results/:sessionId',
            handle: { assessmentBreadcrumb: 'Results' },
            lazy: async () => ({ Component: (await import('./components/career-test/assessment/results/AssessmentResults')).default })
          },
          ...(import.meta.env.DEV ? [{
            path: 'results-preview/:scenario?',
            handle: { assessmentBreadcrumb: 'Results preview' },
            lazy: async () => ({ Component: (await import('./components/career-test/assessment/results/AssessmentResultsPreview')).default })
          }] : []),
          {
            path: 'session',
            handle: { assessmentBreadcrumb: 'Session' },
            lazy: async () => ({ Component: (await import('./components/career-test/assessment/session/AssessmentSession')).default })
          }
        ]
      },
      {
        path: 'profile',
        lazy: async () => ({ Component: (await import('./components/career-test/profile/CareerProfile')).default })
      },
      ...(import.meta.env.DEV ? [{
        path: 'profile-preview/:scenario?',
        lazy: async () => ({ Component: (await import('./components/career-test/profile/CareerProfilePreview')).default }),
        children: [{ path: 'results/:sessionId' }]
      }] : []),
      {
        path: 'guidance',
        lazy: async () => ({ Component: (await import('./components/career-test/guidance/CareerGuidance')).default })
      }
    ]
  },
  {
    path: '/assessment',
    element: null,
    hydrateFallbackElement: <p role="status">Loading assessment…</p>,
    loader: () => replace('/career-test/assessment')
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
