CREATE TABLE vouchers (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id                 UUID NOT NULL REFERENCES firms(id),
  party_id                UUID REFERENCES parties(id),
  voucher_no              VARCHAR(50) NOT NULL,
  financial_year          VARCHAR(9) NOT NULL,   -- e.g. '2025-2026'
  date                    DATE NOT NULL,
  type                    VARCHAR(10) NOT NULL CHECK (type IN ('cash', 'bank', 'neft')),
  entry_type              VARCHAR(10) NOT NULL CHECK (entry_type IN ('debit', 'credit')),
  amount_paise            BIGINT NOT NULL CHECK (amount_paise > 0),
  running_balance_paise   BIGINT NOT NULL,
  narration               TEXT,
  is_deleted              BOOLEAN NOT NULL DEFAULT false,
  created_by              VARCHAR(100) NOT NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by              VARCHAR(100) NOT NULL,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, financial_year, voucher_no)
);

CREATE INDEX idx_vouchers_firm_id   ON vouchers(firm_id);
CREATE INDEX idx_vouchers_party_id  ON vouchers(party_id);
CREATE INDEX idx_vouchers_date      ON vouchers(date DESC);
