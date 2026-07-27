CREATE TABLE jobs (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id             UUID NOT NULL REFERENCES firms(id),
  party_id            UUID NOT NULL REFERENCES parties(id),
  job_no              VARCHAR(50) NOT NULL,
  financial_year      VARCHAR(9) NOT NULL,
  date_received       DATE NOT NULL,
  site_location       TEXT,
  status              VARCHAR(20) NOT NULL DEFAULT 'received'
                        CHECK (status IN ('received', 'in_progress', 'billed', 'closed', 'cancelled')),
  quoted_amount_paise BIGINT CHECK (quoted_amount_paise IS NULL OR quoted_amount_paise >= 0),
  is_deleted          BOOLEAN NOT NULL DEFAULT false,
  created_by          VARCHAR(100) NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by          VARCHAR(100) NOT NULL,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, financial_year, job_no)
);

CREATE TABLE job_units (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_label  VARCHAR(50) NOT NULL,
  normalized_key VARCHAR(50) NOT NULL UNIQUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_bills (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id         UUID NOT NULL REFERENCES jobs(id),
  firm_id        UUID NOT NULL REFERENCES firms(id),
  bill_type      VARCHAR(10) NOT NULL CHECK (bill_type IN ('gst', 'cash')),
  bill_no        VARCHAR(50) NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  date           DATE NOT NULL,
  amount_paise   BIGINT NOT NULL CHECK (amount_paise > 0),
  voucher_id     UUID NOT NULL REFERENCES vouchers(id),
  notes          TEXT,
  is_deleted     BOOLEAN NOT NULL DEFAULT false,
  created_by     VARCHAR(100) NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by     VARCHAR(100) NOT NULL,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, financial_year, bill_type, bill_no)
);

CREATE TABLE job_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  item         TEXT NOT NULL,
  unit_id      UUID REFERENCES job_units(id),
  quantity     NUMERIC(10, 2) NOT NULL DEFAULT 1,
  rate_paise   BIGINT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  bill_id      UUID REFERENCES job_bills(id),
  created_by   VARCHAR(100) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_advances (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  date         DATE NOT NULL,
  voucher_id   UUID NOT NULL REFERENCES vouchers(id),
  created_by   VARCHAR(100) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id     UUID NOT NULL REFERENCES jobs(id),
  comment    TEXT NOT NULL,
  created_by VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_jobs_firm_id ON jobs(firm_id);
CREATE INDEX idx_jobs_party_id ON jobs(party_id);
CREATE INDEX idx_job_bills_job_id ON job_bills(job_id);
CREATE INDEX idx_job_items_job_id ON job_items(job_id);
CREATE INDEX idx_job_items_unbilled ON job_items(job_id) WHERE bill_id IS NULL;
CREATE INDEX idx_job_advances_job_id ON job_advances(job_id);
CREATE INDEX idx_job_comments_job_id ON job_comments(job_id);
