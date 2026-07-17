CREATE TABLE bills (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id         UUID NOT NULL REFERENCES firms(id),
  party_id        UUID NOT NULL REFERENCES parties(id),
  bill_no         VARCHAR(50) NOT NULL,
  vendor_bill_no  VARCHAR(50),
  date            DATE NOT NULL,
  subtotal_paise  BIGINT NOT NULL CHECK (subtotal_paise >= 0),
  tax_paise       BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise     BIGINT NOT NULL CHECK (total_paise >= 0),
  tax_details     JSONB,         -- array of { tax_rate_id, rate_percent, type, amount_paise }
  line_items      JSONB NOT NULL, -- array of { description, quantity, rate_paise, amount_paise, tax_rate_id }
  attachment_url  TEXT,
  is_deleted      BOOLEAN NOT NULL DEFAULT false,
  created_by      VARCHAR(100) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by      VARCHAR(100) NOT NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, bill_no)
);

CREATE INDEX idx_bills_firm_id   ON bills(firm_id);
CREATE INDEX idx_bills_party_id  ON bills(party_id);
CREATE INDEX idx_bills_date      ON bills(date DESC);
