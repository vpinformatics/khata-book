ALTER TABLE job_advances
  ADD COLUMN transaction_mode VARCHAR(20) CHECK (transaction_mode IN ('upi', 'cash', 'cheque', 'online')),
  ADD COLUMN transaction_details TEXT,
  ADD COLUMN comments TEXT,
  ADD COLUMN updated_by VARCHAR(100),
  ADD COLUMN updated_at TIMESTAMPTZ;

UPDATE job_advances SET updated_by = created_by, updated_at = created_at WHERE updated_by IS NULL;

ALTER TABLE job_advances
  ALTER COLUMN updated_by SET NOT NULL,
  ALTER COLUMN updated_at SET NOT NULL,
  ALTER COLUMN updated_at SET DEFAULT NOW();

ALTER TABLE job_comments
  ADD COLUMN updated_at TIMESTAMPTZ;
