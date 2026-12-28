ALTER TABLE "memberships" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
-- A customer's phone may read the offer choices of its own cards, so the card screen can show them.
CREATE POLICY own_cards ON consents FOR SELECT TO konek_wallet USING (membership_id IN (SELECT id FROM memberships));--> statement-breakpoint
GRANT SELECT ON consents TO konek_wallet;
