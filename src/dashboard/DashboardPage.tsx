import { useEffect, useState } from 'react'
import { supabaseClient } from '../lib/supabaseClient'
import type { Account } from '../types/database'

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export function DashboardPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function loadAccounts() {
      const { data } = await supabaseClient.from('accounts').select('*')
      if (active) {
        setAccounts((data as Account[]) ?? [])
        setLoading(false)
      }
    }

    loadAccounts()

    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return null
  }

  if (accounts.length === 0) {
    return (
      <div className="p-4">
        <p className="text-sm text-gray-500">Nenhuma conta sincronizada ainda</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 p-4">
      {accounts.map((account) => (
        <div
          key={account.id}
          className="flex items-center justify-between gap-2 rounded border px-3 py-2"
        >
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{account.institution}</span>
            {account.label && (
              <span className="truncate text-sm text-gray-500">{account.label}</span>
            )}
          </div>
          <span className="shrink-0 font-medium">
            {currencyFormatter.format(account.balance ?? 0)}
          </span>
        </div>
      ))}
    </div>
  )
}
