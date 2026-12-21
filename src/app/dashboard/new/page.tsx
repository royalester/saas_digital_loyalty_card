import { redirect } from "next/navigation";
import { shopTemplates, shopTypes } from "@/config/shop-templates";
import { requireUser } from "@/lib/owner-session";
import { shopsOf } from "@/modules/owners/service";
import { openShop } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Set up your shop" };
export default async function NewShop() {
  if ((await shopsOf(await requireUser())).length) redirect("/dashboard");
  return (
    <Frame title="Set up your shop">
      <ActionForm action={openShop} submit="Create my shop">
        <Field label="Shop name" name="name" minLength={2} maxLength={40} required />
        <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-1 font-bold">What kind of shop?</legend>
          {shopTypes.map((t, i) => <label key={t} className="flex min-h-12 cursor-pointer items-center gap-3 border-2 border-[#b9bcc4] px-3 has-checked:border-[#15171c] has-checked:bg-[#ffd52e]"><input type="radio" name="shopType" value={t} defaultChecked={i === 0} className="size-5 flex-none accent-[#15171c]" />{shopTemplates[t].label}</label>)}
        </fieldset>
        <p>We&apos;ll fill in rewards and a card design that suit your shop. You can change all of it.</p>
      </ActionForm>
    </Frame>
  );
}
