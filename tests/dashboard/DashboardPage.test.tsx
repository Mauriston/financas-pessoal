import { render, screen } from '@testing-library/react'
import { it, expect, vi } from 'vitest'
import { DashboardPage } from '../../src/dashboard/DashboardPage'
import * as supabaseClientModule from '../../src/lib/supabaseClient'

it('renders each account with its balance', async () => {
  vi.spyOn(supabaseClientModule.supabaseClient, 'from').mockReturnValue({
    select: vi.fn().mockResolvedValue({
      data: [{ id: '1', institution: 'Inter', label: 'Conta corrente', balance: 1234.56 }],
      error: null,
    }),
  } as any)
  render(<DashboardPage />)
  expect(await screen.findByText('Inter')).toBeInTheDocument()
  expect(await screen.findByText(/1\.234,56/)).toBeInTheDocument()
})

it('shows an empty state when there are no accounts', async () => {
  vi.spyOn(supabaseClientModule.supabaseClient, 'from').mockReturnValue({
    select: vi.fn().mockResolvedValue({
      data: [],
      error: null,
    }),
  } as any)
  render(<DashboardPage />)
  expect(await screen.findByText('Nenhuma conta sincronizada ainda')).toBeInTheDocument()
})
