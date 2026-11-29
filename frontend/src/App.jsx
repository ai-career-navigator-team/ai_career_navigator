import { lazy, Suspense } from 'react'
import { createBrowserRouter, createRoutesFromElements, Outlet, Route, RouterProvider } from 'react-router-dom'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import About from './pages/About'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import PasswordRecovery from './pages/PasswordRecovery'
import LocaleProvider from './lib/LocaleProvider'
import SessionProvider from './session/SessionProvider'
import RequireSession from './session/RequireSession'
import { UserProvider } from './context/UserContext'
import './styles/integration.css'

const MyProfile = lazy(() => import('./pages/MyProfile'))
const Settings = lazy(() => import('./pages/Settings'))
const MySkills = lazy(() => import('./pages/MySkills'))
const CareerTest = lazy(() => import('./pages/CareerTest'))
const CareerMatch = lazy(() => import('./pages/CareerMatch'))
const InterviewSimulator = lazy(() => import('./pages/InterviewSimulator'))
const CVBuilder = lazy(() => import('./pages/CVBuilder'))
const AIAssistant = lazy(() => import('./pages/AIAssistant'))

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
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </UserProvider>
      </RequireSession>
    }>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/career-test" element={<CareerTest />} />
      <Route path="/career-test/assessment" element={<CareerTest view="assessment" />} />
      <Route path="/career-test/profile" element={<CareerTest view="profile" />} />
      <Route path="/career-test/:id" element={<CareerTest />} />
      <Route path="/career-match" element={<CareerMatch />} />
      <Route element={<RequireSession registeredOnly />}>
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
        <Route path="/my-skills/profile" element={<MySkills profile />} />
        <Route path="/profile" element={<MyProfile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/resume" element={<CVBuilder />} />
        <Route path="/ai-assistant" element={<AIAssistant />} />
      </Route>
    </Route>
  </Route>
))

export default function App() {
  return (
    <LocaleProvider>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </LocaleProvider>
  )
}
