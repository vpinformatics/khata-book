CREATE TABLE installments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id       UUID NOT NULL REFERENCES firms(id),
  party_id      UUID NOT NULL REFERENCES parties(id),
  amount_paise  BIGINT NOT NULL CHECK (amount_paise > 0),
  due_date      DATE NOT NULL,
  status        VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
  paid_at       TIMESTAMPTZ,
  narration     TEXT,
  is_deleted    BOOLEAN NOT NULL DEFAULT false,
  created_by    VARCHAR(100) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by    VARCHAR(100) NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_installments_firm_id   ON installments(firm_id);
CREATE INDEX idx_installments_party_id  ON installments(party_id);
CREATE INDEX idx_installments_due_date  ON installments(due_date);
