import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api, ApiError } from '../api'
import { AppShell } from './AppShell'
import { renderWithProviders } from '../test/render'

describe('AppShell', () => {
  it('renders navigation and reports a connected API', async () => {
    vi.spyOn(api, 'health').mockResolvedValue({
      status: 'ok',
      service: 'teacher-faq-retrieval',
      version: '1.0.0',
      document_count: 12,
      section_count: 47,
    })

    renderWithProviders(
      <AppShell>
        <p>Workspace content</p>
      </AppShell>,
      { route: '/library' },
    )

    expect(screen.getByText('Workspace content')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Policy library' }),
    ).toHaveAttribute('href', '/library')
    expect(
      screen
        .getAllByRole('link', { name: 'Ask a question' })
        .some((link) => link.getAttribute('href') === '/'),
    ).toBe(true)
    expect(await screen.findByText('Local API connected')).toBeInTheDocument()
    expect(screen.getByText('12 documents · 47 sections')).toBeInTheDocument()
  })

  it('opens and closes the mobile navigation', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'health').mockResolvedValue({
      status: 'ok',
      service: 'teacher-faq-retrieval',
      version: '1.0.0',
      document_count: 12,
      section_count: 47,
    })

    renderWithProviders(
      <AppShell>
        <p>Workspace content</p>
      </AppShell>,
    )

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const sidebar = document.getElementById('app-sidebar')!
    expect(sidebar).toHaveClass('sidebar-open')
    const closeButton = within(sidebar).getByRole('button', {
      name: 'Close menu',
    })
    expect(closeButton).toBeInTheDocument()

    await user.click(closeButton)
    expect(sidebar).not.toHaveClass('sidebar-open')
  })

  it('closes the mobile navigation with Escape and restores scroll', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'health').mockResolvedValue({
      status: 'ok',
      service: 'teacher-faq-retrieval',
      version: '1.0.0',
      document_count: 12,
      section_count: 47,
    })

    renderWithProviders(
      <AppShell>
        <p>Workspace content</p>
      </AppShell>,
    )

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const sidebar = document.getElementById('app-sidebar')!
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')

    expect(sidebar).not.toHaveClass('sidebar-open')
    expect(document.body.style.overflow).toBe('')
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus()
  })

  it('shows a retryable banner when the API is offline', async () => {
    vi.spyOn(api, 'health').mockRejectedValue(
      new ApiError({
        type: 'network_error',
        message: 'Could not reach the local policy service.',
      }),
    )

    renderWithProviders(
      <AppShell>
        <p>Workspace content</p>
      </AppShell>,
    )

    expect(
      await screen.findByText('The local policy service is not reachable.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
    expect(screen.getByText('Local API offline')).toBeInTheDocument()
  })
})
