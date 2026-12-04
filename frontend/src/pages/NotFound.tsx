import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Inbox,
  LibraryBig,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'

const routes = [
  {
    to: '/library',
    icon: LibraryBig,
    title: 'Policy library',
    description: 'Browse all approved documents and open the full policy text.',
  },
  {
    to: '/unanswered',
    icon: Inbox,
    title: 'Unanswered log',
    description: 'Review questions the assistant refused to guess at.',
  },
  {
    to: '/how-it-works',
    icon: Compass,
    title: 'How it works',
    description: 'See the scoring rules, thresholds, and privacy boundaries.',
  },
]

export default function NotFound() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="404 · Not found"
        title="That page is not in the index."
        description="The address may be mistyped, or the page may have moved. Search the approved policies, browse the library, or review the unanswered log."
        action={
          <Link to="/" className="button button-primary">
            <ArrowLeft size={15} />
            Back to the assistant
          </Link>
        }
      />

      <nav className="notfound-grid" aria-label="Useful pages">
        {routes.map((route) => {
          const Icon = route.icon
          return (
            <Link key={route.to} to={route.to} className="notfound-card">
              <span className="notfound-icon" aria-hidden="true">
                <Icon size={19} />
              </span>
              <span className="notfound-copy">
                <strong>{route.title}</strong>
                <span>{route.description}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
