ALTER TABLE membership_billing ADD COLUMN billing_interval text NOT NULL DEFAULT 'year'
  CHECK (billing_interval IN ('month', 'year'));

ALTER TABLE membership_billing
  DROP CONSTRAINT membership_billing_contribution_cents_check,
  ADD CONSTRAINT membership_billing_contribution_cents_check CHECK (
    (billing_interval = 'year' AND contribution_cents >= 1000)
    OR (billing_interval = 'month' AND contribution_cents BETWEEN 500 AND 99999900 AND contribution_cents % 100 = 0)
  );
