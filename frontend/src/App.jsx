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
import MySkills from './pages/MySkills'
import SkillComparison from './pages/SkillComparison'
import SkillAssessmentSession, { SkillAssessmentSessionPreview } from './pages/SkillAssessmentSession'
import { assessmentHistorySegment, assessmentInstructionsSegment, assessmentPreviewSegment, assessmentResultsSegment, assessmentRetakeSegment, assessmentSessionSegment, assessmentSetupSegment, mySkillsSections, skillAssessmentSegment, skillComparisonSelectionPath, skillComparisonTypesPath, skillProfilePath } from './components/my-skills/mySkillsSections'




const router = createBrowserRouter([
  { path: '/roadmap/my-roadmaps', lazy: async () => ({ Component: (await import('./pages/MyRoadmaps')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/my-progress', lazy: async () => ({ Component: (await import('./pages/MyProgress')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/generator/career-transition', lazy: async () => ({ Component: (await import('./pages/CareerTransitionSetup')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/generator/career-growth', lazy: async () => ({ Component: (await import('./pages/CareerGrowthSetup')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/generator/custom-roadmap', lazy: async () => ({ Component: (await import('./pages/CustomRoadmapSetup')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/generator/generating', lazy: async () => ({ Component: (await import('./pages/RoadmapGenerating')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/generated', lazy: async () => ({ Component: (await import('./pages/GeneratedRoadmap')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/', element: <Home /> },
  { path: '/roadmap/generator/career-path', lazy: async () => ({ Component: (await import('./pages/CareerPathSetup')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap/generator', lazy: async () => ({ Component: (await import('./pages/CareerRoadmapGenerator')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/roadmap', lazy: async () => ({ Component: (await import('./pages/CareerRoadmapHome')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/dashboard', lazy: async () => ({ Component: (await import('./pages/Dashboard')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/career-match', lazy: async () => ({ Component: (await import('./features/career-match/CareerMatchHome')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/career-match/my-matches', lazy: async () => ({ Component: (await import('./features/career-match/my-matches/MyMatchesPage')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/career-match/compare-careers', lazy: async () => ({ Component: (await import('./features/career-match/compare-careers/CompareCareersPage')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/career-match/explore-careers', lazy: async () => ({ Component: (await import('./features/career-match/explore-careers/ExploreCareersPage')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  {
    path: '/profile',
    lazy: async () => ({ Component: (await import('./pages/MyProfile')).default }),
    hydrateFallbackElement: <p role="status">Loading profile…</p>
  },
  { path: '/my-skills', element: <MySkills /> },
  {
    path: skillComparisonTypesPath,
    lazy: async () => ({ Component: (await import('./pages/SkillComparisonTypes')).default }), hydrateFallbackElement: <p role="status">Loading…</p>,
  },
  { path: skillComparisonSelectionPath, lazy: async () => ({ Component: (await import('./pages/SkillComparisonSelection')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  {
    path: skillProfilePath,
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./pages/MySkillProfile')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
      {
        path: skillAssessmentSegment,
        lazy: async () => ({ Component: (await import('./pages/SkillAssessmentLayout')).default }), hydrateFallbackElement: <p role="status">Loading…</p>,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./pages/SkillAssessment')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
          { path: assessmentSetupSegment, lazy: async () => ({ Component: (await import('./pages/SkillAssessmentSetup')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
          { path: assessmentInstructionsSegment, lazy: async () => ({ Component: (await import('./pages/SkillAssessmentInstructions')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
          { path: assessmentSessionSegment, element: <SkillAssessmentSession /> },
          { path: assessmentPreviewSegment, element: <SkillAssessmentSessionPreview /> },
          { path: assessmentResultsSegment, lazy: async () => ({ Component: (await import('./pages/SkillAssessmentResults')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
          { path: assessmentHistorySegment, lazy: async () => ({ Component: (await import('./pages/SkillAssessmentHistory')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
          { path: assessmentRetakeSegment, lazy: async () => ({ Component: (await import('./pages/SkillAssessmentRetake')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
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
  { path: '/about', lazy: async () => ({ Component: (await import('./pages/About')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/signin', lazy: async () => ({ Component: (await import('./pages/SignIn')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/signup', lazy: async () => ({ Component: (await import('./pages/SignUp')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/settings', lazy: async () => ({ Component: (await import('./pages/Settings')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
  { path: '/ai-assistant', lazy: async () => ({ Component: (await import('./pages/AIAssistant')).default }), hydrateFallbackElement: <p role="status">Loading…</p> },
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
    path: '/learning-hub/:section',
    lazy: async () => ({ Component: (await import('./features/learning-hub/LearningSection')).default }),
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
  {
    path: '/job-finder/*',
    lazy: async () => ({ Component: (await import('./components/opportunity-hub/OpportunityHubDestination')).default }),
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
      },
      ...(import.meta.env.DEV ? [{
        path: 'guidance-preview/:scenario?',
        lazy: async () => ({ Component: (await import('./components/career-test/guidance/CareerGuidancePreview')).default })
      }] : [])
    ]
  },
  {
    path: '/assessment',
    element: null,
    hydrateFallbackElement: <p role="status">Loading assessment…</p>,
    loader: () => replace('/career-test/assessment')
  },
  { path: '*', lazy: async () => ({ Component: (await import('./pages/NotFound')).default }), hydrateFallbackElement: <p role="status">Loading…</p> }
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
