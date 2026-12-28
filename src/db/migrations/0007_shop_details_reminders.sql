ALTER TABLE "balances" ADD COLUMN "claimed" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "balances" ADD COLUMN "reminded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "info" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "reminder" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
-- Owners edit these two themselves. Everything else about the shop stays with the admin connection.
GRANT UPDATE (info, reminder) ON tenants TO konek_app;--> statement-breakpoint
-- On for every plan to start with, so no shop loses anything. Admins can change that in Settings.
INSERT INTO features (key, enabled, sellable, price_centavos) VALUES
  ('along', true, false, 0), ('reminders', true, false, 0), ('details', true, false, 0);--> statement-breakpoint
INSERT INTO plan_features (plan_id, feature_key) SELECT p.id, f.key FROM plans p CROSS JOIN (VALUES ('along'), ('reminders'), ('details')) AS f(key);
