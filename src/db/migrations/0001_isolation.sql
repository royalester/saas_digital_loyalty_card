-- Two restricted roles. The app switches to one of them inside each transaction,
-- so a forgotten filter in application code still cannot cross shops.
DO $$ BEGIN CREATE ROLE konek_app NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE ROLE konek_wallet NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
GRANT konek_app, konek_wallet TO CURRENT_USER;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO konek_app, konek_wallet;--> statement-breakpoint

CREATE FUNCTION app_tenant_id() RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;--> statement-breakpoint
CREATE FUNCTION app_wallet_id() RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT nullif(current_setting('app.wallet_id', true), '')::uuid $$;--> statement-breakpoint

-- Every table is locked by default.
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;--> statement-breakpoint

-- Shop-owned tables: only rows of the current shop.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['subscriptions','tenant_users','branches','staff','staff_devices','memberships','consents',
    'recovery_tokens','programs','program_versions','rewards','tiers','ledger_entries','balances','audit_logs'] LOOP
    EXECUTE format('CREATE POLICY shop_only ON public.%I TO konek_app USING (tenant_id = (SELECT app_tenant_id())) WITH CHECK (tenant_id = (SELECT app_tenant_id()))', t);
  END LOOP;
END $$;--> statement-breakpoint
CREATE POLICY shop_only ON tenants TO konek_app USING (id = (SELECT app_tenant_id())) WITH CHECK (id = (SELECT app_tenant_id()));--> statement-breakpoint
CREATE POLICY read_plans ON plans FOR SELECT TO konek_app USING (true);--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE ON branches, staff, staff_devices, memberships, consents, recovery_tokens, programs, rewards, tiers, balances TO konek_app;--> statement-breakpoint
GRANT DELETE ON tiers TO konek_app;--> statement-breakpoint
GRANT SELECT, INSERT ON program_versions, ledger_entries, audit_logs TO konek_app;--> statement-breakpoint
GRANT SELECT, UPDATE ON tenants TO konek_app;--> statement-breakpoint
-- Shops can read their plan but never change it.
GRANT SELECT ON plans, subscriptions, tenant_users TO konek_app;--> statement-breakpoint

-- Customer wallet: read-only, and only cards held by this phone.
CREATE POLICY own_cards ON memberships FOR SELECT TO konek_wallet USING (wallet_id = (SELECT app_wallet_id()));--> statement-breakpoint
CREATE POLICY own_cards ON balances FOR SELECT TO konek_wallet USING (membership_id IN (SELECT id FROM memberships));--> statement-breakpoint
CREATE POLICY own_cards ON ledger_entries FOR SELECT TO konek_wallet USING (membership_id IN (SELECT id FROM memberships));--> statement-breakpoint
CREATE POLICY own_cards ON tenants FOR SELECT TO konek_wallet USING (id IN (SELECT tenant_id FROM memberships));--> statement-breakpoint
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['programs','program_versions','rewards','tiers'] LOOP
    EXECUTE format('CREATE POLICY own_cards ON public.%I FOR SELECT TO konek_wallet USING (tenant_id IN (SELECT tenant_id FROM memberships))', t);
  END LOOP;
END $$;--> statement-breakpoint
GRANT SELECT ON memberships, balances, ledger_entries, tenants, programs, program_versions, rewards, tiers TO konek_wallet;--> statement-breakpoint

-- Supabase exposes public tables through its data API. Konek+ does not use it, so remove access.
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
    END IF;
  END LOOP;
END $$;--> statement-breakpoint

INSERT INTO plans (id, name, price_centavos, max_members, max_branches, sort) VALUES
  ('free', 'Free', 0, 50, 1, 0), ('starter', 'Starter', 39900, 500, 1, 1), ('pro', 'Pro', 79900, NULL, 5, 2);
