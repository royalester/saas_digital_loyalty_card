import { Locked } from "@/components/features/locked";
import { isHidden, isOn } from "@/config/features";
import { shopAccess } from "@/modules/billing/entitlements";
import { ConfirmButton } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { withTenant } from "@/db/with-tenant";
import { getT } from "@/i18n/server";
import { fromMilli, peso } from "@/lib/numbers";
import { requireOwner } from "@/lib/owner-session";
import { getActiveProgram, listRewards, listTiers } from "@/modules/programs/queries";
import { addReward, addTier, editReward, removeTier, retireReward } from "../../actions";
import { ActionForm, Field } from "../../ui";
import { ProgramForm } from "./program-form";

const row = "flex items-center justify-between gap-3 py-2";
export default async function Rewards() {
  const { tenantId } = await requireOwner();
  const [t, { config, rewards, tiers, access, alongAccess }] = await Promise.all([getT(), withTenant(tenantId, async (tx) => ({ ...(await getActiveProgram(tx, tenantId)), rewards: await listRewards(tx, tenantId), tiers: await listTiers(tx, tenantId), access: (await shopAccess(tx, tenantId)).levels, alongAccess: (await shopAccess(tx, tenantId)).along }))]);
  const r = t.owner.rewards;
  const kind = config.type === "spend_points" ? "points" : "stamps";
  const unit = t.common.unit(kind, 2);
  const along = config.along && isOn(alongAccess);
  // The rule in everyday words, with real numbers from this shop.
  const example = [
    config.type === "visit_stamp" ? r.exVisit(config.stampsPerVisit)
      : config.type === "quantity_stamp" ? r.exQuantity(fromMilli(config.milliPerStamp * 2), config.unitLabel, 2)
      : r.exPoints(peso(config.centavosPerPoint * 10), 10),
    ...(along ? rewards.map((w, i) => `${r.at(w.cost, kind)}: ${w.name}. ${i === rewards.length - 1 ? `${r.restarts}.` : ""}`) : [rewards[0] && r.exReward(rewards[0].cost, kind, rewards[0].name)]),
  ].filter(Boolean).join(" ");
  return (
    <div className="grid gap-7">
      <PageHead title={r.title} text={r.text} />
      <p className="mb-2 flex items-start gap-3 bg-[#ffd52e] p-4 text-lg"><Icon name="sparkle" className="mt-1 size-6" /><span><b>{r.example}:</b> {example}</span></p>
      <div className="grid gap-12 md:grid-cols-2">
        <section><h2 className="mb-4 text-2xl font-extrabold">{r.earn}</h2><ProgramForm config={config} along={isOn(alongAccess)} />{alongAccess === "locked" && <div className="mt-6"><Locked tenantId={tenantId} feature="along" kept={config.along} /></div>}</section>
        <div className="grid content-start gap-12">
          <section>
            <h2 className="mb-2 text-2xl font-extrabold">{r.list}</h2>
            <ul className="mb-6 divide-y-2 border-y-2">{rewards.map((w, i) => (
              <li key={w.id} className="py-2">
                <div className="flex items-center justify-between gap-3"><span><b>{w.name}</b><br />{along ? r.at(w.cost, kind) : `${w.cost} ${unit}`}{w.details && `, ${w.details}`}
                  {along && <span className="block text-[15px] text-[#4b4f59]">{i === rewards.length - 1 ? r.restarts : r.keeps}</span>}</span>
                  <ConfirmButton label={r.remove} title={r.removeTitle(w.name)} text={r.removeText} confirm={r.remove} action={retireReward.bind(null, w.id)} /></div>
                <details><summary aria-label={r.editTitle(w.name)} className="min-h-12 cursor-pointer content-center font-bold underline">{r.edit}</summary>
                  <div className="pb-4 pt-1" key={`${w.name} ${w.details} ${w.cost}`}><ActionForm action={editReward.bind(null, w.id)} submit={r.saveReward}>
                    <Field label={r.reward} name="name" defaultValue={w.name} maxLength={40} required hint={r.editHint} />
                    <Field label={r.details} name="details" defaultValue={w.details} maxLength={80} />
                    <Field label={along ? r.atField(kind) : r.cost(kind)} name="cost" inputMode="numeric" defaultValue={w.cost} required />
                  </ActionForm></div></details>
              </li>))}</ul>
            <ActionForm action={addReward} submit={r.add} icon="plus" clear>
              <Field label={r.reward} name="name" placeholder={r.rewardPlaceholder} maxLength={40} required />
              <Field label={r.details} name="details" placeholder={r.detailsPlaceholder} maxLength={80} />
              <Field label={along ? r.atField(kind) : r.cost(kind)} name="cost" inputMode="numeric" required hint={along ? r.atHint : undefined} />
            </ActionForm>
          </section>
          {!isHidden(access) && <section>
            <h2 className="mb-2 text-2xl font-extrabold">{r.levels}</h2>
            <p className="mb-3">{r.levelsText}</p>
            {access === "locked" && tiers.length > 0 && <p className="mb-3 font-bold">{t.features.owner.levelsPaused}</p>}
            {tiers.length > 0 && <ul className="mb-6 divide-y-2 border-y-2">{tiers.map((l) => (
              <li key={l.id} className={row}><span><b>{l.name}</b><br />{r.levelLine(l.minVisits, l.multiplierPercent / 100)}</span>
                <ConfirmButton label={r.remove} title={r.levelRemoveTitle(l.name)} text={r.levelRemoveText} confirm={r.remove} action={removeTier.bind(null, l.id)} /></li>))}</ul>}
            {!isOn(access) ? <Locked tenantId={tenantId} feature="levels" /> : <ActionForm action={addTier} submit={r.addLevel} icon="plus" clear>
              <Field label={r.levelName} name="name" placeholder={r.levelPlaceholder} maxLength={20} required />
              <Field label={r.visitsNeeded} name="minVisits" inputMode="numeric" required />
              <Field label={r.multiplier} name="multiplier" inputMode="decimal" defaultValue="1.5" required hint={config.type === "spend_points" ? r.multiplierPoints : r.multiplierStamps} />
            </ActionForm>}
          </section>}
        </div>
      </div>
    </div>
  );
}
