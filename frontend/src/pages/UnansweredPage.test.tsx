import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api, ApiError } from '../api'
import UnansweredPage from './UnansweredPage'
import { unresolvedFixture } from '../test/testData'
import { renderWithProviders } from '../test/render'

describe('UnansweredPage', () => {
  it('lists refused questions with reasons and candidates', async () => {
    vi.spyOn(api, 'unresolved').mockResolvedValue(unresolvedFixture)

    renderWithProviders(<UnansweredPage />, { route: '/unanswered' })

    expect(
      await screen.findByText('What is the cafeteria menu this week?'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('When is the next school bus departing?'),
    ).toBeInTheDocument()
    expect(screen.getByText('Below score threshold')).toBeInTheDocument()
    expect(screen.getByText('No matching section')).toBeInTheDocument()
    expect(screen.getByText('AS-002')).toBeInTheDocument()
    expect(screen.getByText('Append-only')).toBeInTheDocument()
    expect(screen.getByText('17%')).toBeInTheDocument()
  })

  it('requests a larger limit when the reviewer changes it', async () => {
    const user = userEvent.setup()
    const unresolved = vi
      .spyOn(api, 'unresolved')
      .mockResolvedValue(unresolvedFixture)

    renderWithProviders(<UnansweredPage />, { route: '/unanswered' })
    await screen.findByText('What is the cafeteria menu this week?')

    await user.selectOptions(screen.getByLabelText('Show'), '50')

    expect(unresolved).toHaveBeenLastCalledWith(50, expect.anything())
  })

  it('shows an empty state when the log has no records', async () => {
    vi.spyOn(api, 'unresolved').mockResolvedValue({ count: 0, records: [] })

    renderWithProviders(<UnansweredPage />, { route: '/unanswered' })

    expect(
      await screen.findByRole('heading', {
        name: 'No unresolved questions logged',
      }),
    ).toBeInTheDocument()
  })

  it('shows a retryable error when the log cannot load', async () => {
    vi.spyOn(api, 'unresolved').mockRejectedValue(
      new ApiError({
        type: 'network_error',
        message: 'Could not reach the local policy service.',
      }),
    )

    renderWithProviders(<UnansweredPage />, { route: '/unanswered' })

    expect(await screen.findByText('Log unavailable')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })
})
