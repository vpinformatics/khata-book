CREATE TABLE tax_rates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_percent  NUMERIC(5,2) NOT NULL CHECK (rate_percent >= 0 AND rate_percent <= 100),
  type          VARCHAR(10) NOT NULL CHECK (type IN ('CGST', 'SGST', 'IGST', 'custom')),
  label         VARCHAR(50) NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed standard GST rates
INSERT INTO tax_rates (rate_percent, type, label) VALUES
  (0,   'IGST', 'GST 0%'),
  (2.5, 'CGST', 'CGST 2.5%'),
  (2.5, 'SGST', 'SGST 2.5%'),
  (6,   'CGST', 'CGST 6%'),
  (6,   'SGST', 'SGST 6%'),
  (9,   'CGST', 'CGST 9%'),
  (9,   'SGST', 'SGST 9%'),
  (14,  'CGST', 'CGST 14%'),
  (14,  'SGST', 'SGST 14%'),
  (5,   'IGST', 'IGST 5%'),
  (12,  'IGST', 'IGST 12%'),
  (18,  'IGST', 'IGST 18%'),
  (28,  'IGST', 'IGST 28%');
