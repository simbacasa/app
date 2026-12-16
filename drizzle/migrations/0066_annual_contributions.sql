ALTER TABLE membership_scheduled_changes
  DROP CONSTRAINT membership_scheduled_changes_check,
  ADD CONSTRAINT membership_scheduled_changes_contribution_cents_check
    CHECK (contribution_cents % 100 = 0 AND
      contribution_cents BETWEEN 500 AND 99999900 AND
      (billing_interval <> 'year' OR contribution_cents >= 2000));
