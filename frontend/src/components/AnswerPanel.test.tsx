import { describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/react'
import { AnswerPanel } from './AnswerPanel'
import { metaFixture, resolvedFixture } from '../test/testData'
import { renderWithProviders } from '../test/render'

describe('AnswerPanel', () => {
  it('shows the cited answer, source metadata and score breakdown', () => {
    renderWithProviders(
      <AnswerPanel response={resolvedFixture} weights={metaFixture.weights} />,
    )

    expect(
      screen.getByRole('heading', { name: 'Time expectations' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Year 7 students should expect 45 to 60 minutes of homework per night/,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(/Academic Office/)).toBeInTheDocument()
    expect(screen.getByText(/Quoted verbatim/)).toBeInTheDocument()
    expect(screen.getByText('homework')).toBeInTheDocument()
    expect(screen.getByText('55% weight')).toBeInTheDocument()
    expect(screen.getByText('82%')).toBeInTheDocument()
    expect(
      screen.getByText('Support and missed homework'),
    ).toBeInTheDocument()
  })

  it('copies the full citation to the clipboard', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    renderWithProviders(<AnswerPanel response={resolvedFixture} />)

    await user.click(screen.getByRole('button', { name: /copy citation/i }))

    expect(writeText).toHaveBeenCalledWith(
      resolvedFixture.results[0].citation,
    )
    expect(await screen.findByText('Citation copied')).toBeInTheDocument()
  })

  it('links the answer to the full policy document', () => {
    renderWithProviders(<AnswerPanel response={resolvedFixture} />)

    expect(
      screen.getByRole('link', { name: /read the policy/i }),
    ).toHaveAttribute('href', '/library/HW-001#HW-001-S1')
  })
})
