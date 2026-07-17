CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE firms (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                            VARCHAR(200) NOT NULL,
  msme_reg_no                     VARCHAR(50),
  address                         TEXT,
  priority_sequence               INTEGER NOT NULL UNIQUE,
  financial_year_turnover_paise   BIGINT NOT NULL DEFAULT 0 CHECK (financial_year_turnover_paise >= 0),
  threshold_paise                 BIGINT NOT NULL DEFAULT 2000000 CHECK (threshold_paise > 0),
  status                          VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
