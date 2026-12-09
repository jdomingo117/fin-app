import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export type AmmaStatus = 'awaiting' | 'received' | 'reviewed' | 'not_required'

export interface YearSummary {
  financial_year: number
  first_activity_date: string
  last_activity_date: string
  activity_count: number
  disposal_count: number
  purchases_cents: number
  redemptions_cents: number
  reinvested_distributions_cents: number
  cash_distributions_cents: number
  fees_cents: number
  brokerage_cents: number
}

interface TaxRecord {
  financial_year: number
  amma_status: AmmaStatus
}

export const statusLabels: Record<AmmaStatus, string> = {
  awaiting: 'Awaiting statement',
  received: 'Statement received',
  reviewed: 'Reviewed',
  not_required: 'Not required',
}

export const yearLabel = (endingYear: number) => `FY ${endingYear - 1}–${String(endingYear).slice(-2)}`

function csvCell(value: string | number) {
  const text = String(value)
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** An investment account's financial-year totals, the AMMA statement status of each year and the CSV export. */
export function useInvestmentTaxRecords(accountId: string) {
  const [summaries, setSummaries] = useState<YearSummary[]>([])
  const [records, setRecords] = useState<Record<number, AmmaStatus>>({})
  const [loading, setLoading] = useState(true)
  const [savingYear, setSavingYear] = useState<number | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true); setError('')
    Promise.all([
      supabase.from('investment_financial_year_summary').select('*').eq('account_id', accountId).order('financial_year', { ascending: false }),
      supabase.from('investment_tax_records').select('financial_year, amma_status').eq('account_id', accountId),
    ]).then(([summaryResult, recordResult]) => {
      if (cancelled) return
      if (summaryResult.error || recordResult.error) {
        setError('Financial-year records could not be loaded.')
      } else {
        setSummaries((summaryResult.data ?? []) as YearSummary[])
        setRecords(Object.fromEntries(((recordResult.data ?? []) as TaxRecord[]).map((record) => [record.financial_year, record.amma_status])))
      }
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [accountId])

  const updateStatus = async (financialYear: number, ammaStatus: AmmaStatus) => {
    setSavingYear(financialYear); setError('')
    const { error: functionError } = await supabase.functions.invoke('update-investment-tax-record', {
      body: { account_id: accountId, financial_year: financialYear, amma_status: ammaStatus },
    })
    if (functionError) setError('The statement status could not be saved. Your previous status is unchanged.')
    else setRecords((current) => ({ ...current, [financialYear]: ammaStatus }))
    setSavingYear(null)
  }

  const downloadSummary = () => {
    const headers = ['financial_year', 'activity_count', 'disposal_count', 'purchases_aud', 'redemptions_aud', 'reinvested_distributions_aud', 'cash_distributions_aud', 'fees_aud', 'brokerage_aud', 'amma_status']
    const rows = summaries.map((summary) => [
      yearLabel(summary.financial_year), summary.activity_count, summary.disposal_count,
      (summary.purchases_cents / 100).toFixed(2), (summary.redemptions_cents / 100).toFixed(2),
      (summary.reinvested_distributions_cents / 100).toFixed(2), (summary.cash_distributions_cents / 100).toFixed(2),
      (summary.fees_cents / 100).toFixed(2), (summary.brokerage_cents / 100).toFixed(2),
      statusLabels[records[summary.financial_year] ?? 'awaiting'],
    ])
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `investment-record-summary-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const statusOf = (financialYear: number) => records[financialYear] ?? 'awaiting'
  return { summaries, statusOf, loading, savingYear, error, updateStatus, downloadSummary }
}
