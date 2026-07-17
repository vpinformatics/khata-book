import { getAllFirms, getActiveFirm, getFirmById } from '@/lib/db/firms.repo'
import { Firm } from '@/types'
export { getCurrentFinancialYear } from '@/lib/utils/financial-year'

export interface FirmWithThresholdStatus extends Firm {
  turnover_percent: number
  is_near_threshold: boolean  // >= 90%
  is_at_threshold: boolean    // >= 100%
}

export async function getFirmsWithStatus(): Promise<FirmWithThresholdStatus[]> {
  const firms = await getAllFirms()
  return firms.map((firm) => {
    const percent = (firm.financial_year_turnover_paise / firm.threshold_paise) * 100
    return {
      ...firm,
      turnover_percent: Math.min(percent, 100),
      is_near_threshold: percent >= 90,
      is_at_threshold: percent >= 100,
    }
  })
}

export async function resolveTargetFirm(
  manualFirmId?: string | null
): Promise<Firm> {
  if (manualFirmId) {
    const firm = await getFirmById(manualFirmId)
    if (!firm) throw new Error(`Firm ${manualFirmId} not found`)
    return firm
  }

  const active = await getActiveFirm()
  if (!active) {
    throw new Error(
      'All firms have reached the ₹20L threshold. Please configure a new firm or manually select one.'
    )
  }
  return active
}

