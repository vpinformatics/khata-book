import { useEffect, useState } from 'react'

// Shared "amount auto-calculates from quantity × rate, but stays manually
// overridable" behavior used by both the add-item and edit-item forms.
export function useItemAmount(initialQuantity: string, initialRate: string, initialAmount: string) {
  const [quantity, setQuantity] = useState(initialQuantity)
  const [rate, setRate] = useState(initialRate)
  const [amount, setAmount] = useState(initialAmount)
  const [amountTouched, setAmountTouched] = useState(false)

  useEffect(() => {
    if (amountTouched) return
    const q = parseFloat(quantity)
    const r = parseFloat(rate)
    if (!isNaN(q) && !isNaN(r)) {
      setAmount((q * r).toFixed(2))
    }
  }, [quantity, rate, amountTouched])

  function reset(newQuantity: string, newRate: string, newAmount: string) {
    setAmountTouched(false)
    setQuantity(newQuantity)
    setRate(newRate)
    setAmount(newAmount)
  }

  return {
    quantity, setQuantity,
    rate, setRate,
    amount, setAmount: (v: string) => { setAmountTouched(true); setAmount(v) },
    reset,
  }
}
