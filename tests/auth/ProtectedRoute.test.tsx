import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi, it, expect } from 'vitest'
import { ProtectedRoute } from '../../src/auth/ProtectedRoute'
import * as useAuthModule from '../../src/auth/useAuth'

it('redirects to /login when there is no user', () => {
  vi.spyOn(useAuthModule, 'useAuth').mockReturnValue({
    user: null,
    loading: false,
    signIn: vi.fn(),
    signOut: vi.fn(),
  })
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ProtectedRoute>
        <div>Conteúdo privado</div>
      </ProtectedRoute>
    </MemoryRouter>
  )
  expect(screen.queryByText('Conteúdo privado')).not.toBeInTheDocument()
})
