-- Optional spending cap for a trip, in integer cents. Null means no target was set.
ALTER TABLE trips ADD COLUMN budget_target_cents INTEGER;
