import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Component, lazy, Suspense, useLayoutEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ContentProvider } from './data/content'
import { LangProvider, useLang } from './i18n/lang'
import { FloatingActions, Footer, Intro, TopBar } from './components/Chrome'
import Home from './pages/Home'

const Ads = lazy(() => import('./pages/Ads'))
const Websites = lazy(() => import('./pages/Websites'))
const WebsiteProject = lazy(() => import('./pages/WebsiteProject'))
const Software = lazy(() => import('./pages/Software'))
const Social = lazy(() => import('./pages/Social'))
const Design = lazy(() => import('./pages/Design'))
const AdVideos = lazy(() => import('./pages/AdVideos'))
const Cinematic = lazy(() => import('./pages/Cinematic'))
const Clients = lazy(() => import('./pages/Clients'))
const Admin = lazy(() => import('./pages/Admin'))
const NotFound = lazy(() => import('./pages/NotFound'))

class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false }
  static getDerivedStateFromError() {
    return { err: true }
  }
  render() {
    if (this.state.err) return <ErrorView />
    return this.props.children
  }
}
function ErrorView() {
  const { t } = useLang()
  return (
    <div className="container-x grid min-h-[60vh] place-items-center text-center">
      <div>
        <h1 className="h-section">{t('error.title')}</h1>
        <button className="btn-primary mt-8" onClick={() => window.location.reload()}>
          {t('error.reload')}
        </button>
      </div>
    </div>
  )
}

function PageFallback() {
  return <div className="min-h-[80vh]" aria-busy="true" />
}

function ScrollTop() {
  const { pathname } = useLocation()
  const g = group(pathname)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [g])
  return null
}

/** route group so /ads -> /ads/30-sec does not replay the page transition */
const group = (p: string) => (p.startsWith('/ads/videos') ? '/ads/videos' : p.startsWith('/websites/p/') || p.startsWith('/clients/') ? p : p.split('/').slice(0, 2).join('/') || '/')

function Shell() {
  const location = useLocation()
  const admin = location.pathname.startsWith('/admin')
  const bare = admin
  // /software draws its own nav inside the panel (reel design): no DTS top bar or floating buttons there
  const ownNav = location.pathname === '/software' || location.pathname.startsWith('/software/')
  return (
    <>
      {!bare && <Intro />}
      {!bare && !ownNav && <TopBar />}
      <ScrollTop />
      <main id="main" className="min-h-[70vh]">
        <Boundary>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={group(location.pathname)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ type: 'spring', stiffness: 260, damping: 32, mass: 0.8, opacity: { duration: 0.22 } }}
            >
              <Suspense fallback={<PageFallback />}>
                <Routes location={location}>
                  <Route path="/" element={<Home />} />
                  <Route path="/ads" element={<Ads />} />
                  <Route path="/ads/videos" element={<AdVideos />} />
                  <Route path="/ads/videos/:cat" element={<AdVideos />} />
                  <Route path="/ads/:pkg" element={<Ads />} />
                  <Route path="/websites" element={<Websites />} />
                  <Route path="/websites/p/:slug" element={<WebsiteProject />} />
                  <Route path="/websites/:sector" element={<Websites />} />
                  <Route path="/software" element={<Software />} />
                  <Route path="/software/:slug" element={<Software />} />
                  <Route path="/social" element={<Social />} />
                  <Route path="/social/:pkg" element={<Social />} />
                  <Route path="/design" element={<Design />} />
                  <Route path="/offers" element={<Navigate to="/ads#offers" replace />} />
                  <Route path="/offers/:combo" element={<OfferRedirect />} />
                  <Route path="/cinematic" element={<Cinematic />} />
                  <Route path="/clients" element={<Clients />} />
                  <Route path="/clients/:slug" element={<Clients />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </Boundary>
      </main>
      {!bare && <Footer />}
      {!bare && !ownNav && <FloatingActions />}
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LangProvider>
        <ContentProvider>
          <Shell />
        </ContentProvider>
      </LangProvider>
    </MotionConfig>
  )
}

/** old /offers/<combo> links: the combo cards now sit at the bottom of /ads (founder 27 Dec) */
function OfferRedirect() {
  const { combo } = useParams()
  return <Navigate to={`/ads?offer=${encodeURIComponent(combo ?? '')}`} replace />
}
