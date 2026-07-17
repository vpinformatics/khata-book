CREATE TABLE parties (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id                 UUID NOT NULL REFERENCES firms(id),
  name                    VARCHAR(200) NOT NULL,
  contact                 VARCHAR(100),
  opening_balance_paise   BIGINT NOT NULL DEFAULT 0,
  created_by              VARCHAR(100) NOT NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by              VARCHAR(100) NOT NULL,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_parties_firm_id ON parties(firm_id);
