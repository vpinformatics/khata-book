import { getAllFirms, getActiveFirm, getFirmById, resetStaleFirmTurnovers } from '@/lib/db/firms.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { Firm } from '@/types'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'
export { getCurrentFinancialYear } from '@/lib/utils/financial-year'

export interface FirmWithThresholdStatus extends Firm {
  turnover_percent: number
  is_near_threshold: boolean  // >= 90%
  is_at_threshold: boolean    // >= 100%
}

// Rolls over any firm still tagged with a prior financial year — self-healing,
// no external scheduler required. See resetStaleFirmTurnovers in firms.repo.ts.
export async function ensureFreshTurnover(): Promise<void> {
  const currentFY = getCurrentFinancialYear()
  const resetFirms = await resetStaleFirmTurnovers(currentFY)
  for (const firm of resetFirms) {
    await logAudit({
      entity_name: 'firms',
      entity_id: firm.id,
      action: 'update',
      new_value: { financial_year_turnover_paise: 0, turnover_financial_year: currentFY, reason: 'financial_year_rollover' },
      user_id: 'system',
    })
  }
}

export async function getFirmsWithStatus(): Promise<FirmWithThresholdStatus[]> {
  await ensureFreshTurnover()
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

  await ensureFreshTurnover()
  const active = await getActiveFirm()
  if (!active) {
    throw new Error(
      'All firms have reached the ₹20L threshold. Please configure a new firm or manually select one.'
    )
  }
  return active
}

