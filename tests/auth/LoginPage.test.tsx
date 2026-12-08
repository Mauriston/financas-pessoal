import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, it, expect } from 'vitest'
import { LoginPage } from '../../src/auth/LoginPage'
import * as useAuthModule from '../../src/auth/useAuth'

it('shows a clear error message on invalid credentials', async () => {
  vi.spyOn(useAuthModule, 'useAuth').mockReturnValue({
    user: null,
    loading: false,
    signIn: vi.fn().mockResolvedValue({ error: 'Invalid login credentials' }),
    signOut: vi.fn(),
  })
  render(<LoginPage />)
  await userEvent.type(screen.getByLabelText(/e-mail/i), 'a@b.com')
  await userEvent.type(screen.getByLabelText(/senha/i), 'wrong')
  await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
  expect(await screen.findByText(/invalid login credentials/i)).toBeInTheDocument()
})
