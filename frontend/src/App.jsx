import { lazy, Suspense } from 'react'
import { createBrowserRouter, createRoutesFromElements, Navigate, Outlet, Route, RouterProvider } from 'react-router-dom'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import About from './pages/About'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import PasswordRecovery from './pages/PasswordRecovery'
import NotFound from './pages/NotFound'
import { useLocale } from './lib/locale'
import LocaleProvider from './lib/LocaleProvider'
import SessionProvider from './session/SessionProvider'
import RequireSession from './session/RequireSession'
import { UserProvider } from './context/UserContext'
import { ThemeProvider } from './context/ThemeContext'
import './styles/integration.css'

const MyRoadmap = lazy(() => import('./pages/MyRoadmap'))
const CareerRoadmapGenerator = lazy(() => import('./pages/CareerRoadmapGenerator'))
const LearningHub = lazy(() => import('./pages/LearningHub'))
const JobFinder = lazy(() => import('./pages/JobFinder'))
const Support = lazy(() => import('./pages/Support'))
const MyProfile = lazy(() => import('./pages/MyProfile'))
const Settings = lazy(() => import('./pages/Settings'))
const MySkills = lazy(() => import('./pages/MySkills'))
const MySkillProfile = lazy(() => import('./pages/MySkillProfile'))
const SkillAssessmentLayout = lazy(() => import('./pages/SkillAssessmentLayout'))
const SkillAssessment = lazy(() => import('./pages/SkillAssessment'))
const SkillAttempt = lazy(() => import('./pages/SkillWorkspaceViews').then(module => ({ default: module.SkillAttempt })))
const SkillDevelopment = lazy(() => import('./pages/SkillWorkspaceViews').then(module => ({ default: module.SkillDevelopment })))
const ExploreSkills = lazy(() => import('./pages/SkillWorkspaceViews').then(module => ({ default: module.ExploreSkills })))
const SkillComparisonFlow = lazy(() => import('./pages/SkillComparisonFlow'))
const SkillAssessmentSetup = lazy(() => import('./pages/SkillAssessmentSetup'))
const CareerTest = lazy(() => import('./pages/CareerTest'))
const CareerMatch = lazy(() => import('./pages/CareerMatch'))
const InterviewSimulator = lazy(() => import('./pages/InterviewSimulator'))
const CVBuilder = lazy(() => import('./pages/CVBuilder'))
const AIAssistant = lazy(() => import('./pages/AIAssistant'))

function RouteLoading() {
  const { t } = useLocale()
  return <p className="integration-status" role="status">{t('Loading page…', '正在加载页面…')}</p>
}

const router = createBrowserRouter(createRoutesFromElements(
  <Route>
    <Route path="/" element={<Home />} />
    <Route path="/about" element={<About />} />
    <Route path="/signin" element={<SignIn />} />
    <Route path="/password-recovery" element={<PasswordRecovery />} />
    <Route path="/signup" element={<SignUp />} />
    <Route element={
      <RequireSession>
        <UserProvider>
          <Suspense fallback={<RouteLoading />}>
            <Outlet />
          </Suspense>
        </UserProvider>
      </RequireSession>
    }>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/career-test" element={<CareerTest />} />
      <Route path="/career-test/assessment" element={<CareerTest view="assessment" />} />
      <Route path="/assessment" element={<Navigate to="/career-test/assessment" replace />} />
      <Route path="/career-test/assessment/session" element={<CareerTest view="session" />} />
      <Route path="/career-test/assessment/completed/:id" element={<CareerTest view="complete" />} />
      <Route path="/career-test/assessment/results/:id" element={<CareerTest view="results" />} />
      <Route path="/career-test/profile" element={<CareerTest view="profile" />} />
      <Route path="/career-test/guidance" element={<CareerTest view="guidance" />} />
      <Route path="/career-test/:id" element={<CareerTest />} />
      <Route path="/career-match" element={<CareerMatch />} />
      <Route path="/career-match/my-matches" element={<CareerMatch view="results" />} />
      <Route path="/career-match/saved" element={<CareerMatch view="saved" />} />
      <Route path="/career-match/explore" element={<CareerMatch view="explore" />} />
      <Route path="/career-match/explore-careers" element={<CareerMatch view="explore" />} />
      <Route path="/career-match/compare-careers" element={<CareerMatch view="compare" />} />
      <Route path="/career-match/explore-careers/:id" element={<CareerMatch view="profession" />} />
      <Route path="/learning-hub/my-book" element={<Navigate to="/learning-hub?view=notebooks" replace />} />
      <Route path="/learning-hub/explore" element={<LearningHub section="catalog" />} />
      <Route path="/learning-hub/my-learning" element={<LearningHub section="started" />} />
      <Route path="/learning-hub/paths" element={<LearningHub section="paths" />} />
      <Route path="/learning-hub/projects" element={<LearningHub section="practice" />} />
      <Route path="/learning-hub/saved" element={<LearningHub section="saved" />} />
      <Route path="/learning-hub/certificates" element={<LearningHub section="certificates" />} />
      <Route path="/learning-hub/:challengeId?" element={<LearningHub />} />
      <Route path="/job-finder/:destination?" element={<JobFinder />} />
      <Route element={<RequireSession registeredOnly />}>
        <Route path="/roadmap/generated" element={<MyRoadmap generated />} />
        <Route path="/roadmap/my-roadmaps" element={<MyRoadmap library />} />
        <Route path="/roadmap/my-progress" element={<MyRoadmap progress />} />
        <Route path="/roadmap/:id?" element={<MyRoadmap />} />
        <Route path="/roadmap/generator" element={<CareerRoadmapGenerator />} />
        <Route path="/roadmap/generator/:planType" element={<MyRoadmap setup />} />
        <Route path="/support/:id?" element={<Support />} />
        <Route path="/interview-simulator" element={<InterviewSimulator />} />
        <Route path="/interview-simulator/general" element={<InterviewSimulator view="setup" mode="mixed" />} />
        <Route path="/interview-simulator/technical" element={<InterviewSimulator view="setup" mode="technical" />} />
        <Route path="/interview-simulator/behavioral" element={<InterviewSimulator view="setup" mode="behavioral" />} />
        <Route path="/interview-simulator/custom" element={<InterviewSimulator view="setup" mode="custom" />} />
        <Route path="/interview-simulator/progress" element={<InterviewSimulator view="progress" />} />
        <Route path="/interview-simulator/history" element={<InterviewSimulator view="history" />} />
        <Route path="/interview-simulator/session" element={<InterviewSimulator view="session" />} />
        <Route path="/interview-simulator/results/:id" element={<InterviewSimulator view="results" />} />
        <Route path="/interview-simulator/:id" element={<InterviewSimulator view="session" />} />
        <Route path="/my-skills" element={<MySkills />} />
        <Route path="/my-skills/comparison" element={<Navigate to="/my-skills/profile#skill-comparison" replace />} />
        <Route path="/my-skills/comparison/compare" element={<SkillComparisonFlow />} />
        <Route path="/my-skills/comparison/compare/select" element={<SkillComparisonFlow select />} />
        <Route path="/my-skills/development" element={<SkillDevelopment />} />
        <Route path="/my-skills/explore" element={<ExploreSkills />} />
        <Route path="/my-skills/profile" element={<MySkillProfile />} />
        <Route path="/my-skills/profile/assessment" element={<SkillAssessmentLayout />}>
          <Route index element={<SkillAssessment />} />
          <Route path="setup" element={<SkillAssessmentSetup />} />
          <Route path="instructions" element={<SkillAssessmentSetup instructions />} />
          <Route path="history" element={<SkillAssessment view="history" />} />
          <Route path="results" element={<SkillAssessment view="results" />} />
          <Route path="retake" element={<SkillAssessmentSetup retake />} />
          <Route path=":attemptId" element={<SkillAttempt />} />
        </Route>
        <Route path="/profile" element={<MyProfile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/resume" element={<CVBuilder />} />
        <Route path="/ai-assistant" element={<AIAssistant />} />
      </Route>
    </Route>
    <Route path="*" element={<NotFound />} />
  </Route>
))

export default function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <SessionProvider>
          <RouterProvider router={router} />
        </SessionProvider>
      </ThemeProvider>
    </LocaleProvider>
  )
}
