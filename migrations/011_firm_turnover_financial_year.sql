ALTER TABLE firms ADD COLUMN turnover_financial_year VARCHAR(9);

UPDATE firms SET turnover_financial_year =
  CASE WHEN EXTRACT(MONTH FROM CURRENT_DATE) >= 4
    THEN EXTRACT(YEAR FROM CURRENT_DATE)::text || '-' || (EXTRACT(YEAR FROM CURRENT_DATE) + 1)::text
    ELSE (EXTRACT(YEAR FROM CURRENT_DATE) - 1)::text || '-' || EXTRACT(YEAR FROM CURRENT_DATE)::text
  END
WHERE turnover_financial_year IS NULL;

ALTER TABLE firms ALTER COLUMN turnover_financial_year SET NOT NULL;
