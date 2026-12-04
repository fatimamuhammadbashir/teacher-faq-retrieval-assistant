import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { api, ApiError } from '../api'
import DocumentPage from './DocumentPage'
import { documentFixture } from '../test/testData'
import { renderWithProviders } from '../test/render'

function renderDocument(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/library/:docId" element={<DocumentPage />} />
    </Routes>,
    { route },
  )
}

describe('DocumentPage', () => {
  it('shows the full policy, metadata and section list', async () => {
    vi.spyOn(api, 'document').mockResolvedValue(documentFixture)

    renderDocument('/library/HW-001')

    expect(
      await screen.findByRole('heading', { name: 'Homework Policy' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Time expectations' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Setting and recording' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/2 sections/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /ask about this policy/i }),
    ).toHaveAttribute('href', '/?tag=homework')
    expect(
      screen.getAllByText('Indexed terms used for matching'),
    ).toHaveLength(2)
  })

  it('copies a document-level citation', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    vi.spyOn(api, 'document').mockResolvedValue(documentFixture)

    renderDocument('/library/HW-001')
    await screen.findByRole('heading', { name: 'Homework Policy' })

    await user.click(screen.getByRole('button', { name: /copy citation/i }))

    expect(writeText).toHaveBeenCalledWith(
      'Homework Policy (HW-001), data/documents/homework_policy.md',
    )
    expect(await screen.findByText('Citation copied')).toBeInTheDocument()
  })

  it('shows a not-found state for an unknown document', async () => {
    vi.spyOn(api, 'document').mockRejectedValue(
      new ApiError(
        { type: 'not_found', message: 'Unknown document: NOPE-999' },
        404,
      ),
    )

    renderDocument('/library/NOPE-999')

    expect(
      await screen.findByRole('heading', { name: 'Policy not found' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to the library/i })).toHaveAttribute(
      'href',
      '/library',
    )
  })
})
