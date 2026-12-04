import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  BookOpenCheck,
  ChevronRight,
  Compass,
  Inbox,
  LibraryBig,
  Menu,
  MessageSquarePlus,
  MessageSquareText,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react'
import { useHealth } from '../hooks/useApiResources'
import { pluralise } from '../utils'

const navItems = [
  { to: '/', label: 'Ask a question', icon: MessageSquareText, end: true },
  { to: '/library', label: 'Policy library', icon: LibraryBig, end: false },
  { to: '/unanswered', label: 'Unanswered log', icon: Inbox, end: false },
  { to: '/how-it-works', label: 'How it works', icon: Compass, end: false },
]

function pageLabel(pathname: string): string {
  if (pathname === '/') return 'Ask a question'
  if (pathname.startsWith('/library/')) return 'Policy detail'
  if (pathname.startsWith('/library')) return 'Policy library'
  if (pathname.startsWith('/unanswered')) return 'Unanswered log'
  if (pathname.startsWith('/how-it-works')) return 'How it works'
  return 'Page not found'
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const health = useHealth()
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previousPath = useRef(location.pathname)

  useEffect(() => {
    const page = pageLabel(location.pathname)
    document.title =
      page === 'Ask a question'
        ? 'Policy Desk · Teacher FAQ Assistant'
        : `${page} · Policy Desk`
  }, [location.pathname])

  useEffect(() => {
    if (previousPath.current === location.pathname) return
    previousPath.current = location.pathname
    if (!menuOpen) return
    setMenuOpen(false)
  }, [location.pathname, menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      menuButtonRef.current?.focus()
    }
  }, [menuOpen])

  const openMenu = () => setMenuOpen(true)
  const closeMenu = () => setMenuOpen(false)

  const onAskPage = location.pathname === '/'
  const online = health.data?.status === 'ok'
  const statusLabel = health.loading
    ? 'Checking local API'
    : online
      ? 'Local API connected'
      : 'Local API offline'

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside
        id="app-sidebar"
        className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}
      >
        <div className="sidebar-head">
          <Link to="/" className="brand" aria-label="Policy Desk home">
            <span className="brand-mark" aria-hidden="true">
              PD
            </span>
            <span className="brand-copy">
              <strong>Policy Desk</strong>
              <em>Teacher FAQ assistant</em>
            </span>
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-button sidebar-close"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="side-nav" aria-label="Workspace">
          <span className="nav-label">Workspace</span>
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
                onClick={closeMenu}
              >
                <Icon size={17} aria-hidden="true" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        <div className="side-note">
          <span className="side-note-icon" aria-hidden="true">
            <BookOpenCheck size={16} />
          </span>
          <div>
            <strong>Rule-based retrieval</strong>
            <span>
              {health.data
                ? `${health.data.document_count} documents · ${health.data.section_count} sections`
                : 'Approved policy index'}
            </span>
          </div>
        </div>

        <div className="side-footer">
          <span className={`api-status ${!online && !health.loading ? 'offline' : ''}`}>
            <span className="status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
          <span className="side-version">
            {health.data ? `v${health.data.version}` : 'Local only'}
          </span>
        </div>
      </aside>

      {menuOpen ? (
        <button
          type="button"
          className="scrim"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={closeMenu}
        />
      ) : null}

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={menuButtonRef}
              type="button"
              className="icon-button mobile-menu"
              aria-label="Open menu"
              aria-controls="app-sidebar"
              aria-expanded={menuOpen}
              onClick={openMenu}
            >
              <Menu size={20} />
            </button>
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <span>Policy Desk</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>{pageLabel(location.pathname)}</strong>
            </nav>
          </div>
          <div className="topbar-actions">
            {onAskPage ? (
              <Link to="/library" className="button button-secondary button-small">
                <LibraryBig size={16} />
                Browse policies
              </Link>
            ) : (
              <Link to="/" className="button button-primary button-small">
                <MessageSquarePlus size={16} />
                Ask a question
              </Link>
            )}
          </div>
        </header>

        {health.error ? (
          <div className="api-banner" role="status">
            <WifiOff size={17} aria-hidden="true" />
            <div>
              <strong>The local policy service is not reachable.</strong>
              <span>
                Start it with <code>python app.py serve-ui</code>, or run{' '}
                <code>python app.py serve</code> while the Vite dev server is
                running.
              </span>
            </div>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={health.reload}
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        ) : null}

        <main id="main-content" className="page" tabIndex={-1}>
          {children}
        </main>

        <footer className="site-footer">
          <span>
            Policy Desk · {pluralise(health.data?.document_count ?? 12, 'approved document')}
          </span>
          <span>Synthetic sample policies · local only · no API keys</span>
        </footer>
      </div>
    </div>
  )
}
