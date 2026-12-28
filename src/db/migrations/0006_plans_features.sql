CREATE TABLE "feature_interest" (
	"tenant_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_interest_tenant_id_feature_key_pk" PRIMARY KEY("tenant_id","feature_key")
);
--> statement-breakpoint
CREATE TABLE "features" (
	"key" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"sellable" boolean DEFAULT false NOT NULL,
	"price_centavos" integer DEFAULT 0 NOT NULL,
	"copy" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_features" (
	"plan_id" text NOT NULL,
	"feature_key" text NOT NULL,
	CONSTRAINT "plan_features_plan_id_feature_key_pk" PRIMARY KEY("plan_id","feature_key")
);
--> statement-breakpoint
CREATE TABLE "subscription_addons" (
	"tenant_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"ends_at" timestamp with time zone,
	CONSTRAINT "subscription_addons_tenant_id_feature_key_pk" PRIMARY KEY("tenant_id","feature_key")
);
--> statement-breakpoint
CREATE TABLE "tenant_features" (
	"tenant_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"allowed" boolean NOT NULL,
	"ends_at" timestamp with time zone,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_features_tenant_id_feature_key_pk" PRIMARY KEY("tenant_id","feature_key")
);
--> statement-breakpoint
ALTER TABLE "payment_submissions" DROP CONSTRAINT "payment_months";--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD COLUMN "kind" text DEFAULT 'plan' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD COLUMN "items" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD COLUMN "shown_centavos" integer;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "max_staff" integer;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "feature_interest" ADD CONSTRAINT "feature_interest_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_interest" ADD CONSTRAINT "feature_interest_feature_key_features_key_fk" FOREIGN KEY ("feature_key") REFERENCES "public"."features"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_features" ADD CONSTRAINT "plan_features_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_features" ADD CONSTRAINT "plan_features_feature_key_features_key_fk" FOREIGN KEY ("feature_key") REFERENCES "public"."features"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_addons" ADD CONSTRAINT "subscription_addons_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_addons" ADD CONSTRAINT "subscription_addons_feature_key_features_key_fk" FOREIGN KEY ("feature_key") REFERENCES "public"."features"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_features" ADD CONSTRAINT "tenant_features_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_features" ADD CONSTRAINT "tenant_features_feature_key_features_key_fk" FOREIGN KEY ("feature_key") REFERENCES "public"."features"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD CONSTRAINT "payment_months" CHECK (("payment_submissions"."kind" = 'plan' and "payment_submissions"."months" in (1, 3, 6, 12)) or ("payment_submissions"."kind" = 'addons' and "payment_submissions"."months" = 0));--> statement-breakpoint
ALTER TABLE features ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE subscription_addons ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE tenant_features ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE feature_interest ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Shops can read what they have, and never change it. Only the admin connection writes these.
CREATE POLICY read_all ON features FOR SELECT TO konek_app, konek_wallet USING (true);--> statement-breakpoint
CREATE POLICY read_all ON plan_features FOR SELECT TO konek_app, konek_wallet USING (true);--> statement-breakpoint
CREATE POLICY shop_only ON subscription_addons FOR SELECT TO konek_app USING (tenant_id = (SELECT app_tenant_id()));--> statement-breakpoint
CREATE POLICY shop_only ON tenant_features FOR SELECT TO konek_app USING (tenant_id = (SELECT app_tenant_id()));--> statement-breakpoint
CREATE POLICY shop_only ON feature_interest TO konek_app USING (tenant_id = (SELECT app_tenant_id())) WITH CHECK (tenant_id = (SELECT app_tenant_id()));--> statement-breakpoint
GRANT SELECT ON features, plan_features, subscription_addons TO konek_app;--> statement-breakpoint
-- The reason is a note between admins, so neither role can read it.
GRANT SELECT (tenant_id, feature_key, allowed, ends_at) ON tenant_features TO konek_app, konek_wallet;--> statement-breakpoint
GRANT SELECT, INSERT ON feature_interest TO konek_app;--> statement-breakpoint
-- A customer's card shows levels and the shop's design, so it needs to know what the shop's plan includes.
CREATE POLICY read_plans_wallet ON plans FOR SELECT TO konek_wallet USING (true);--> statement-breakpoint
CREATE POLICY own_cards ON subscriptions FOR SELECT TO konek_wallet USING (tenant_id IN (SELECT tenant_id FROM memberships));--> statement-breakpoint
CREATE POLICY own_cards ON subscription_addons FOR SELECT TO konek_wallet USING (tenant_id IN (SELECT tenant_id FROM memberships));--> statement-breakpoint
CREATE POLICY own_cards ON tenant_features FOR SELECT TO konek_wallet USING (tenant_id IN (SELECT tenant_id FROM memberships));--> statement-breakpoint
GRANT SELECT ON plans, subscriptions, features, plan_features, subscription_addons TO konek_wallet;--> statement-breakpoint
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON public.features, public.plan_features, public.subscription_addons, public.tenant_features, public.feature_interest FROM %I', r);
    END IF;
  END LOOP;
END $$;--> statement-breakpoint
-- Starting setup. Admins change all of it in Settings.
INSERT INTO features (key, enabled, sellable, price_centavos) VALUES
  ('designs', true, false, 0), ('reviews', true, true, 9900), ('levels', true, true, 9900), ('export', true, true, 9900);--> statement-breakpoint
INSERT INTO plan_features (plan_id, feature_key) VALUES
  ('starter', 'designs'), ('pro', 'designs'), ('pro', 'reviews'), ('pro', 'levels'), ('pro', 'export');--> statement-breakpoint
UPDATE plans SET max_staff = CASE id WHEN 'free' THEN 2 WHEN 'starter' THEN 5 END;
