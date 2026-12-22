CREATE TABLE "admin_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"tenant_id" uuid,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"plan_id" text NOT NULL,
	"months" integer NOT NULL,
	"amount_centavos" integer NOT NULL,
	"method" text NOT NULL,
	"reference" text NOT NULL,
	"reference_key" text NOT NULL,
	"proof" "bytea" NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"note" text,
	"submitted_by" uuid NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"period_ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_months" CHECK ("payment_submissions"."months" in (1, 3, 6, 12)),
	CONSTRAINT "payment_status" CHECK ("payment_submissions"."status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "payment_method" CHECK ("payment_submissions"."method" in ('gcash', 'bank'))
);
--> statement-breakpoint
CREATE TABLE "platform_admins" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "suspend_reason" text;--> statement-breakpoint
ALTER TABLE "admin_log" ADD CONSTRAINT "admin_log_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD CONSTRAINT "payment_submissions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD CONSTRAINT "payment_submissions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_log_created_at_index" ON "admin_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "admin_log_tenant_id_created_at_index" ON "admin_log" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "payment_submissions_tenant_id_created_at_index" ON "payment_submissions" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "payment_submissions_status_created_at_index" ON "payment_submissions" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_reference_once" ON "payment_submissions" USING btree ("reference_key") WHERE "payment_submissions"."status" <> 'rejected';--> statement-breakpoint
-- Platform tables: locked for both app roles. Only the admin code, on the unrestricted connection, reads them.
ALTER TABLE "admin_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_admins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Owners see and send their own shop's payments. Approving happens only on the admin connection, so no UPDATE.
ALTER TABLE "payment_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY shop_only ON "payment_submissions" TO konek_app USING (tenant_id = (SELECT app_tenant_id())) WITH CHECK (tenant_id = (SELECT app_tenant_id()));--> statement-breakpoint
GRANT SELECT, INSERT ON "payment_submissions" TO konek_app;--> statement-breakpoint
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON public.admin_log, public.platform_admins, public.platform_settings, public.payment_submissions FROM %I', r);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
-- Owners may change only how their shop looks, never its suspension or address.
REVOKE UPDATE ON tenants FROM konek_app;--> statement-breakpoint
GRANT UPDATE (name, theme_id, theme_options) ON tenants TO konek_app;
