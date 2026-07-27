import { query } from './query'
import { PartyFirmBalance } from '@/types'

export interface PartyFirmBalanceWithFirm extends PartyFirmBalance {
  firm_name: string
  firm_priority: number
}

export async function getBalancesForParty(partyId: string): Promise<PartyFirmBalanceWithFirm[]> {
  const result = await query<PartyFirmBalanceWithFirm>(
    `SELECT b.*, f.name AS firm_name, f.priority_sequence AS firm_priority
     FROM party_firm_balances b
     JOIN firms f ON b.firm_id = f.id
     WHERE b.party_id = $1
     ORDER BY f.priority_sequence ASC`,
    [partyId]
  )
  return result.rows
}

export async function upsertOpeningBalance(
  partyId: string,
  firmId: string,
  openingBalancePaise: number,
  updatedBy: string
): Promise<PartyFirmBalance> {
  const result = await query<PartyFirmBalance>(
    `INSERT INTO party_firm_balances (party_id, firm_id, opening_balance_paise, updated_by)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (party_id, firm_id)
     DO UPDATE SET opening_balance_paise = $3, updated_by = $4, updated_at = NOW()
     RETURNING *`,
    [partyId, firmId, openingBalancePaise, updatedBy]
  )
  return result.rows[0]
}
