import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useQueuePage } from '../lib/queuePage'
import { useData } from '../contexts/DataContext'
import { useReport } from './useReport'

export interface InvestmentActivity {
  id: string
  trade_date: string
  activity_type: string
  quantity_delta: string
  unit_price: string | null
  value_cents: number
  brokerage_cents: number
  source_label: string
}

interface CashLink {
  state: 'auto' | 'suggested' | 'confirmed'
  activity_id: string
  transaction: { account_id: string; date: string; amount: number } | null
}

/** One page of an investment account's activities, the cash movement linked to each, and the price refresh. */
export function useInvestmentActivity(accountId: string) {
  const { accounts, refreshData } = useData()
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const page = useQueuePage<InvestmentActivity>('investment_activities', 'trade_date', { account_id: accountId }, refreshKey)
  const activities = page.data?.rows ?? []
  const ids = activities.map(a => a.id)
  const funding = useReport(['activity funding', accountId, ids, refreshKey], async tenant => {
    if (!ids.length) return []
    const { data, error } = await supabase.from('investment_cash_links')
      .select('state,activity_id,transaction:transactions!investment_cash_links_transaction_id_fkey(account_id,date,amount)')
      .eq('tenant_id', tenant).in('activity_id', ids).in('state', ['confirmed', 'auto', 'suggested'])
    if (error) throw error
    return data as unknown as CashLink[]
  })
  const cashLinkByActivity = new Map((funding.data ?? []).map(link => [link.activity_id, link]))

  /** Where the cash for this activity came from or went, such as "From Everyday · confirmed". */
  const cashMovement = (activity: InvestmentActivity) => {
    const link = cashLinkByActivity.get(activity.id)
    if (!link) return null
    const name = accounts.find(account => account.id === link.transaction?.account_id)?.name ?? 'Bank account'
    return { direction: activity.activity_type === 'redemption' ? 'To' : 'From', name, state: link.state }
  }

  const refreshPrice = async () => {
    setRefreshing(true); setError('')
    try {
      const { error: fnError } = await supabase.functions.invoke('sync-investment-prices', {
        body: { account_id: accountId, trigger: 'manual' },
      })
      if (fnError) throw fnError
      await refreshData()
      setRefreshKey(value => value + 1)
    } catch {
      setError('The latest verified Vanguard price could not be refreshed. Your last good valuation is unchanged.')
    } finally {
      setRefreshing(false)
    }
  }

  return { page, funding, activities, cashMovement, refreshPrice, refreshing, error }
}
