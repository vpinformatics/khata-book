CREATE TABLE party_firm_balances (
  party_id              UUID NOT NULL REFERENCES parties(id),
  firm_id               UUID NOT NULL REFERENCES firms(id),
  opening_balance_paise BIGINT NOT NULL DEFAULT 0,
  updated_by            VARCHAR(100) NOT NULL,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  PRIMARY KEY (party_id, firm_id)
);

INSERT INTO party_firm_balances (party_id, firm_id, opening_balance_paise, updated_by, updated_at)
SELECT id, firm_id, opening_balance_paise, updated_by, updated_at
FROM parties;

DROP INDEX IF EXISTS idx_parties_firm_id;

ALTER TABLE parties
  DROP COLUMN firm_id,
  DROP COLUMN opening_balance_paise;
