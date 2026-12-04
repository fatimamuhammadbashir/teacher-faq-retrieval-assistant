import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { api } from '../api'
import HowItWorksPage from './HowItWorksPage'
import { metaFixture } from '../test/testData'
import { renderWithProviders } from '../test/render'

describe('HowItWorksPage', () => {
  it('shows the live thresholds, weights and privacy boundaries', async () => {
    vi.spyOn(api, 'meta').mockResolvedValue(metaFixture)

    renderWithProviders(<HowItWorksPage />, { route: '/how-it-works' })

    expect(await screen.findByText('55%')).toBeInTheDocument()
    expect(screen.getByText('25%')).toBeInTheDocument()
    expect(screen.getByText('15%')).toBeInTheDocument()
    expect(screen.getByText('5%')).toBeInTheDocument()
    expect(screen.getByText('35%')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'No source means no answer.' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Recent questions are stored only in this browser/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'What the interface never does' }),
    ).toBeInTheDocument()
  })
})
