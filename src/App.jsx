import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import LegacyRedirect from './components/LegacyRedirect'
import { AuthProvider } from './contexts/AuthContext'
import { useAuth } from './contexts/auth-context'
import AccountSuspended from './pages/AccountSuspended'
import { ProtectedRoute } from './components/ProtectedRoute'
import ErrorBoundary from './components/ErrorBoundary'
import LoginPanel from './public/LoginPanel'
import Register from './pages/Register'
import PublicHome from './pages/PublicHome'

// Cada pantalla se descarga solo cuando se visita: la portada y el acceso ya no cargan las lecciones, el panel docente ni el examen.
// Tras publicar una versión nueva, una pestaña vieja puede pedir un archivo que ya no existe: se recarga una sola vez.
function lazyPage(loader, key = 'default') {
  return lazy(() => loader().then(module => {
    try { sessionStorage.removeItem('munchira-chunk-reload') } catch { /* sin almacenamiento */ }
    return { default: module[key] }
  }).catch(error => {
    let reloaded = true
    try { reloaded = sessionStorage.getItem('munchira-chunk-reload') === '1'; if (!reloaded) sessionStorage.setItem('munchira-chunk-reload', '1') } catch { /* sin almacenamiento */ }
    if (!reloaded) { window.location.reload(); return new Promise(() => {}) }
    throw error
  }))
}
const Layout = lazyPage(() => import('./components/Layout'))
const CurriculumLesson = lazyPage(() => import('./public/CurriculumLesson'))
const AppHome = lazyPage(() => import('./pages/AppHome'))
const TeacherPanel = lazyPage(() => import('./pages/TeacherPanel'))
const Diagnostic = lazyPage(() => import('./pages/Diagnostic'))
const CycleModules = lazyPage(() => import('./pages/CycleModules'))
const ModuleView = lazyPage(() => import('./pages/ModuleView'))
const Review = lazyPage(() => import('./pages/Review'))
const ReviewerMode = lazyPage(() => import('./pages/ReviewerMode'))
const ReviewerUnit = lazyPage(() => import('./pages/ReviewerUnit'))
const AdminUsers = lazyPage(() => import('./pages/AdminUsers'))
const ForgotPassword = lazyPage(() => import('./pages/ForgotPassword'))
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'))
const Account = lazyPage(() => import('./pages/Account'))
const CompleteProfile = lazyPage(() => import('./pages/CompleteProfile'))
const Inbox = lazyPage(() => import('./pages/Inbox'))
const StaffInbox = lazyPage(() => import('./pages/StaffInbox'))
const CumulativeReview = lazyPage(() => import('./pages/CumulativeReview'))
const A1FinalExam = lazyPage(() => import('./pages/A1FinalExam'))
const BlogIndex = lazyPage(() => import('./public/Blog'), 'BlogIndex')
const BlogArticle = lazyPage(() => import('./public/Blog'), 'BlogArticle')
const GrammarIndex = lazyPage(() => import('./public/Grammar'), 'GrammarIndex')
const GrammarArticle = lazyPage(() => import('./public/Grammar'), 'GrammarArticle')
const CourseIndex = lazyPage(() => import('./public/Curriculum'), 'CourseIndex')
const CourseLevel = lazyPage(() => import('./public/Curriculum'), 'CourseLevel')
const Privacy = lazyPage(() => import('./pages/Legal'), 'Privacy')
const Terms = lazyPage(() => import('./pages/Legal'), 'Terms')
const A1FinalExamReview = lazyPage(() => import('./pages/A1FinalExam'), 'A1FinalExamReview')
const A2FinalExamReview = lazyPage(() => import('./pages/A2FinalExam'))

// Mientras alguien está en el acceso o el registro, se descargan en segundo plano las partes que verá al entrar (el menú
// con sus avisos y el panel), para que entrar no espere esa descarga.
const WARM_UP = [() => import('./components/Layout'), () => import('./pages/AppHome'), () => import('./pages/CycleModules')]
// Si alguien ya tiene sesión y entra directo a una pantalla privada, sus partes se bajan a la vez que se carga su perfil
// (no una detrás de otra): el menú y la pantalla de esa ruta.
const ROUTE_PARTS = [
  [/^\/app(\/|$)/, () => import('./pages/AppHome')], [/^\/cycle(\/|$)/, () => import('./pages/CycleModules')],
  [/^\/teacher\/buzon/, () => import('./pages/StaffInbox')], [/^\/teacher(\/|$)/, () => import('./pages/TeacherPanel')],
  [/^\/buzon/, () => import('./pages/Inbox')], [/^\/review(\/|$)/, () => import('./pages/Review')],
  [/^\/cursos\/A1\/unidad\//, () => import('./public/CurriculumLesson')], [/^\/cursos\/A1\/examen-final/, () => import('./pages/A1FinalExam')],
]
function hasStoredSession() {
  try { return Object.keys(localStorage).some(key => /^sb-.+-auth-token$/.test(key)) } catch { return false }
}
if (typeof window !== 'undefined' && hasStoredSession()) {
  const parts = ROUTE_PARTS.find(([pattern]) => pattern.test(window.location.pathname))
  if (parts) for (const load of [() => import('./components/Layout'), parts[1]]) load().catch(() => {})
}
function useWarmUp(pathname) {
  useEffect(() => {
    if (pathname !== '/login' && pathname !== '/register') return undefined
    const timer = setTimeout(() => { for (const load of WARM_UP) load().catch(() => {}) }, 1200)
    return () => clearTimeout(timer)
  }, [pathname])
}

/** Pantalla de carga mientras llega la parte de la web que se visita; el menú y el resto de la página no desaparecen. */
function Pg({ children }) {
  return <Suspense fallback={<div className="screen-center"><p className="loading-text">Cargando...</p></div>}>{children}</Suspense>
}

function AppRoutes() {
  const location = useLocation()
  const { suspended } = useAuth()
  useWarmUp(location.pathname)
  if (suspended) return <AccountSuspended />
  const background = location.pathname === '/login' ? location.state?.backgroundLocation : null
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Routes location={background || location}>
        <Route path="/" element={<PublicHome />} />
        <Route path="/cursos" element={<Pg><CourseIndex /></Pg>} />
        <Route path="/cursos/A1/unidad/:number" element={<Pg><CurriculumLesson /></Pg>} />
        <Route path="/cursos/A1/examen-final" element={<ProtectedRoute><Pg><Layout><Pg><A1FinalExam /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/cursos/:level" element={<Pg><CourseLevel /></Pg>} />
        <Route path="/blog" element={<Pg><BlogIndex /></Pg>} />
        <Route path="/blog/:slug" element={<Pg><BlogArticle /></Pg>} />
        <Route path="/gramatica" element={<Pg><GrammarIndex /></Pg>} />
        <Route path="/gramatica/:slug" element={<Pg><GrammarArticle /></Pg>} />
        {/* La antigua «lección de muestra» es la Unidad 1 de A1: una sola dirección por unidad. */}
        <Route path="/leccion-modelo" element={<LegacyRedirect to="/cursos/A1/unidad/1" />} />
        <Route path="/login" element={<><PublicHome /><LoginPanel /></>} />
        <Route path="/register" element={<Register />} />
        <Route path="/recuperar" element={<Pg><ForgotPassword /></Pg>} />
        <Route path="/restablecer" element={<Pg><ResetPassword /></Pg>} />
        <Route path="/privacidad" element={<Pg><Privacy /></Pg>} />
        <Route path="/terminos" element={<Pg><Terms /></Pg>} />
        <Route path="/app" element={<ProtectedRoute><Pg><Layout><Pg><AppHome /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/cuenta" element={<ProtectedRoute><Pg><Layout><Pg><Account /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/completar-datos" element={<ProtectedRoute><Pg><CompleteProfile /></Pg></ProtectedRoute>} />
        <Route path="/diagnostic" element={<ProtectedRoute><Pg><Diagnostic /></Pg></ProtectedRoute>} />
        <Route path="/cycle" element={<ProtectedRoute><Pg><Layout><Pg><CycleModules /></Pg></Layout></Pg></ProtectedRoute>} />
        {/* Los módulos antiguos solo se consultan desde el revisor (Archivo); el alumno vuelve a «Mi curso». */}
        <Route path="/module/:moduleId" element={<Navigate to="/cycle" replace />} />
        <Route path="/review" element={<ProtectedRoute><Pg><Layout><Pg><Review /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/repaso-acumulado" element={<ProtectedRoute><Pg><Layout><Pg><CumulativeReview /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/buzon" element={<ProtectedRoute><Pg><Layout><Pg><Inbox /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/buzon/:id" element={<ProtectedRoute><Pg><Layout><Pg><Inbox /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/teacher/buzon" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><StaffInbox /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/teacher" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><TeacherPanel /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/usuarios" element={<ProtectedRoute allowedRoles={['admin']}><Pg><Layout><Pg><AdminUsers /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><ReviewerMode /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor/modulo/:moduleId" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><ModuleView preview /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor/A1/examen-final" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><A1FinalExamReview /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor/A2/examen-final" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><A2FinalExamReview /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor/A1/unidad/:number" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><ReviewerUnit /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor/A2/unidad/:number" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Layout><Pg><ReviewerUnit level="A2" /></Pg></Layout></Pg></ProtectedRoute>} />
        <Route path="/revisor/diagnostico" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><Pg><Diagnostic preview /></Pg></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/cycle" replace />} />
      </Routes>
      {background && <LoginPanel />}
    </ErrorBoundary>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
