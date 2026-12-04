import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api, ApiError } from '../api'
import AskPage from './AskPage'
import {
  fallbackFixture,
  metaFixture,
  resolvedFixture,
} from '../test/testData'
import { renderWithProviders } from '../test/render'

async function ready() {
  await screen.findByRole('option', { name: 'Homework' })
}

describe('AskPage', () => {
  it('submits a question and renders the cited answer', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)
    const search = vi.spyOn(api, 'search').mockResolvedValue(resolvedFixture)

    renderWithProviders(<AskPage />)
    await ready()

    await user.type(
      screen.getByLabelText('Your question'),
      'How much homework should Year 7 get?',
    )
    await user.click(
      screen.getByRole('button', { name: /find an approved answer/i }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Time expectations' }),
    ).toBeInTheDocument()
    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({
        query: 'How much homework should Year 7 get?',
        tag: null,
        topK: 3,
      }),
    )

    const stored = JSON.parse(
      localStorage.getItem('policy-desk-recent-questions-v1') ?? '[]',
    )
    expect(stored[0]).toMatchObject({
      query: 'How much homework should Year 7 get?',
      resolved: true,
      resultLabel: 'Time expectations',
    })
  })

  it('shows a fallback when no approved source matches', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)
    vi.spyOn(api, 'search').mockResolvedValue(fallbackFixture)

    renderWithProviders(<AskPage />)
    await ready()

    await user.type(
      screen.getByLabelText('Your question'),
      'What is the cafeteria menu this week?',
    )
    await user.click(
      screen.getByRole('button', { name: /find an approved answer/i }),
    )

    expect(
      await screen.findByRole('heading', { name: 'No approved answer found' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Refused, not guessed')).toBeInTheDocument()
    expect(screen.getByText('Marking and Feedback Policy')).toBeInTheDocument()
  })

  it('runs a tag-filtered sample question with its tag', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)
    const search = vi.spyOn(api, 'search').mockResolvedValue(resolvedFixture)

    renderWithProviders(<AskPage />)
    await ready()

    await user.click(
      screen.getByRole('button', {
        name: /What happens if a student misses an exam/,
      }),
    )

    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({
        query: 'What happens if a student misses an exam?',
        tag: 'exams',
      }),
    )
  })

  it('applies the selected policy area to a search', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)
    const search = vi.spyOn(api, 'search').mockResolvedValue(resolvedFixture)

    renderWithProviders(<AskPage />)
    await ready()

    await user.selectOptions(screen.getByLabelText('Policy area'), 'exams')
    await user.type(screen.getByLabelText('Your question'), 'exam absence')
    await user.click(
      screen.getByRole('button', { name: /find an approved answer/i }),
    )

    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({ tag: 'exams' }),
    )
  })

  it('shows a retryable error when the local service fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)
    vi.spyOn(api, 'search').mockRejectedValue(
      new ApiError({
        type: 'network_error',
        message: 'Could not reach the local policy service.',
      }),
    )

    renderWithProviders(<AskPage />)
    await ready()

    await user.type(screen.getByLabelText('Your question'), 'homework')
    await user.click(
      screen.getByRole('button', { name: /find an approved answer/i }),
    )

    expect(await screen.findByText('Search unavailable')).toBeInTheDocument()
    expect(
      screen.getByText('Could not reach the local policy service.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('keeps the submit button disabled until a question is entered', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)
    vi.spyOn(api, 'search').mockResolvedValue(resolvedFixture)

    renderWithProviders(<AskPage />)
    await ready()

    const submit = screen.getByRole('button', {
      name: /find an approved answer/i,
    })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Your question'), '   ')
    expect(submit).toBeDisabled()
  })
})
