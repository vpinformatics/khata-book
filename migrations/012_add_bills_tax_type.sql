ALTER TABLE bills
  ADD COLUMN tax_type VARCHAR(10) NOT NULL DEFAULT 'none' CHECK (tax_type IN ('CGST_SGST', 'IGST', 'none'));
