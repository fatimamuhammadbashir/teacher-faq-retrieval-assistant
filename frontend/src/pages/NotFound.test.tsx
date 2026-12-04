import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import NotFound from './NotFound'
import { renderWithProviders } from '../test/render'

describe('NotFound', () => {
  it('gives the missing route a heading and useful next steps', () => {
    renderWithProviders(<NotFound />, { route: '/missing-page' })

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'That page is not in the index.',
      }),
    ).toBeInTheDocument()
    const links = within(
      screen.getByRole('navigation', { name: 'Useful pages' }),
    )
    expect(
      links.getByRole('link', { name: /policy library/i }),
    ).toHaveAttribute('href', '/library')
    expect(
      links.getByRole('link', { name: /unanswered log/i }),
    ).toHaveAttribute('href', '/unanswered')
    expect(
      links.getByRole('link', { name: /how it works/i }),
    ).toHaveAttribute('href', '/how-it-works')
    expect(
      screen.getByRole('link', { name: /back to the assistant/i }),
    ).toHaveAttribute('href', '/')
  })
})
