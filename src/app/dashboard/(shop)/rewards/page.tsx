import { withTenant } from "@/db/with-tenant";
import { requireOwner } from "@/lib/owner-session";
import { getActiveProgram, listRewards, listTiers } from "@/modules/programs/queries";
import { unitName } from "@/modules/programs/schema";
import { addReward, addTier, removeTier, retireReward } from "../../actions";
import { ActionForm, ConfirmButton, Field } from "../../ui";
import { ProgramForm } from "./program-form";

const row = "flex items-center justify-between gap-3 py-2";
export default async function Rewards() {
  const { tenantId } = await requireOwner();
  const { config, rewards, tiers } = await withTenant(tenantId, async (tx) => ({ ...(await getActiveProgram(tx, tenantId)), rewards: await listRewards(tx, tenantId), tiers: await listTiers(tx, tenantId) }));
  const unit = unitName(config.type);
  return (
    <div className="grid gap-12 md:grid-cols-2">
      <section><h2 className="mb-4 text-2xl font-extrabold">How customers earn</h2><ProgramForm config={config} /></section>
      <div className="grid content-start gap-12">
        <section>
          <h2 className="mb-2 text-2xl font-extrabold">Rewards</h2>
          <ul className="mb-6 divide-y-2 border-y-2">{rewards.map((r) => (
            <li key={r.id} className={row}><span><b>{r.name}</b><br />{r.cost} {unit}{r.details && `, ${r.details}`}</span><ConfirmButton label="Remove" ask={`Remove ${r.name}? Customers can no longer claim it.`} action={retireReward.bind(null, r.id)} /></li>))}</ul>
          <ActionForm action={addReward} submit="Add reward">
            <Field label="Reward" name="name" placeholder="Free coffee" maxLength={40} required />
            <Field label="Details (optional)" name="details" placeholder="Any 12 oz drink" maxLength={80} />
            <Field label={`Cost in ${unit}`} name="cost" inputMode="numeric" required />
          </ActionForm>
        </section>
        <section>
          <h2 className="mb-2 text-2xl font-extrabold">Levels</h2>
          <p className="mb-3">Regulars earn faster. Counted from visits in the last 12 months.</p>
          {tiers.length > 0 && <ul className="mb-6 divide-y-2 border-y-2">{tiers.map((t) => (
            <li key={t.id} className={row}><span><b>{t.name}</b><br />{t.minVisits} visits, earns {t.multiplierPercent / 100}x</span><ConfirmButton label="Remove" ask={`Remove the ${t.name} level?`} action={removeTier.bind(null, t.id)} /></li>))}</ul>}
          <ActionForm action={addTier} submit="Add level">
            <Field label="Level name" name="name" placeholder="Silver" maxLength={20} required />
            <Field label="Visits needed" name="minVisits" inputMode="numeric" required />
            <Field label="Earns how many times more" name="multiplier" inputMode="decimal" defaultValue="1.5" required
              hint={config.type === "spend_points" ? "1.5 means 10 points become 15." : "Results round down: at 1.5x, 1 stamp stays 1 and 2 stamps become 3."} />
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
