import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api, ApiError } from '../api'
import LibraryPage from './LibraryPage'
import { documentsFixture } from '../test/testData'
import { renderWithProviders } from '../test/render'

describe('LibraryPage', () => {
  it('lists the approved documents with real metadata', async () => {
    vi.spyOn(api, 'documents').mockResolvedValue(documentsFixture)

    renderWithProviders(<LibraryPage />, { route: '/library' })

    expect(
      await screen.findByRole('heading', { name: 'Homework Policy' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Marking and Feedback Policy' }),
    ).toBeInTheDocument()
    expect(screen.getByText('2 documents shown of 2')).toBeInTheDocument()
    expect(screen.getAllByText('Academic Office').length).toBeGreaterThan(0)
  })

  it('filters by free text and restores the list when filters clear', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'documents').mockResolvedValue(documentsFixture)

    renderWithProviders(<LibraryPage />, { route: '/library' })
    await screen.findByRole('heading', { name: 'Homework Policy' })

    await user.type(screen.getByLabelText('Search documents'), 'Marking')
    expect(
      screen.getByRole('heading', { name: 'Marking and Feedback Policy' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Homework Policy' }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getAllByRole('button', { name: /clear filters/i })[0],
    )
    expect(
      screen.getByRole('heading', { name: 'Homework Policy' }),
    ).toBeInTheDocument()
  })

  it('reads a policy-area filter from the URL', async () => {
    vi.spyOn(api, 'documents').mockResolvedValue(documentsFixture)

    renderWithProviders(<LibraryPage />, { route: '/library?tag=homework' })

    expect(
      await screen.findByRole('heading', { name: 'Homework Policy' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Marking and Feedback Policy' }),
    ).not.toBeInTheDocument()
    expect(screen.getAllByText('Homework').length).toBeGreaterThan(0)
  })

  it('shows an empty state when no filters match', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'documents').mockResolvedValue(documentsFixture)

    renderWithProviders(<LibraryPage />, { route: '/library' })
    await screen.findByRole('heading', { name: 'Homework Policy' })

    await user.type(screen.getByLabelText('Search documents'), 'zzzz')

    expect(
      screen.getByRole('heading', { name: 'No policies match those filters' }),
    ).toBeInTheDocument()
  })

  it('shows a retryable error when the library cannot load', async () => {
    vi.spyOn(api, 'documents').mockRejectedValue(
      new ApiError({
        type: 'network_error',
        message: 'Could not reach the local policy service.',
      }),
    )

    renderWithProviders(<LibraryPage />, { route: '/library' })

    expect(await screen.findByText('Library unavailable')).toBeInTheDocument()
    expect(
      screen.getByText('Could not reach the local policy service.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })
})
