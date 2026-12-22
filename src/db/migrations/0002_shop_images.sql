CREATE TABLE "shop_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"data" "bytea" NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kind" CHECK ("shop_images"."kind" in ('logo', 'photo'))
);
--> statement-breakpoint
ALTER TABLE "shop_images" ADD CONSTRAINT "shop_images_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_images_tenant_id_kind_index" ON "shop_images" USING btree ("tenant_id","kind");--> statement-breakpoint
-- Same isolation as every other shop table. Pictures are read publicly through the app, never through Supabase's data API.
ALTER TABLE "shop_images" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY shop_only ON "shop_images" TO konek_app USING (tenant_id = (SELECT app_tenant_id())) WITH CHECK (tenant_id = (SELECT app_tenant_id()));--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "shop_images" TO konek_app;--> statement-breakpoint
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON public.shop_images FROM %I', r); END IF;
  END LOOP;
END $$;
