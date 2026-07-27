export function getCurrentFinancialYear(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  return month >= 4 ? `${year}-${year + 1}` : `${year - 1}-${year}`
}

// '2025-2026' -> '2526' — the short form used on job bill numbers (INV/2526/001)
export function getFinancialYearShortCode(financialYear: string): string {
  const [start, end] = financialYear.split('-')
  return start.slice(2) + end.slice(2)
}
