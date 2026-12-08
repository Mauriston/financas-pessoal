import { describe, it, expect, vi } from 'vitest'

describe('supabaseClient', () => {
  it('throws a clear error when VITE_SUPABASE_URL is missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anykey')
    await expect(import('../../src/lib/supabaseClient')).rejects.toThrow(
      /VITE_SUPABASE_URL/
    )
  })
})
