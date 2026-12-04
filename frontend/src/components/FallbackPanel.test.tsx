import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { FallbackPanel } from './FallbackPanel'
import { fallbackFixture } from '../test/testData'
import { renderWithProviders } from '../test/render'

describe('FallbackPanel', () => {
  it('refuses clearly and labels suggestions as not answers', () => {
    renderWithProviders(<FallbackPanel response={fallbackFixture} />)

    expect(
      screen.getByRole('heading', { name: 'No approved answer found' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Refused, not guessed')).toBeInTheDocument()
    expect(screen.getByText('Not answers')).toBeInTheDocument()
    expect(
      screen.getByText(/added to the unresolved log/),
    ).toBeInTheDocument()
    expect(screen.getByText('Marking and Feedback Policy')).toBeInTheDocument()
    expect(
      screen.queryByText(/Reports and grades/),
    ).toBeInTheDocument()
    expect(screen.queryByText(/45 to 60 minutes/)).not.toBeInTheDocument()
  })

  it('shows a correction without turning it into an answer', () => {
    renderWithProviders(
      <FallbackPanel
        response={{
          ...fallbackFixture,
          corrections: { homewrok: 'homework' },
        }}
      />,
    )

    expect(screen.getByText('homewrok')).toBeInTheDocument()
    expect(screen.getByText('homework')).toBeInTheDocument()
    expect(screen.queryByText('Approved answer')).not.toBeInTheDocument()
  })
})
