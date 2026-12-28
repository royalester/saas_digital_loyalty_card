import type { Lang } from ".";

/** Filipino for the messages services send back. Keyed by the English text, so a new message falls back to English, never to nothing. */
const fil: Record<string, string> = {
  "This was already undone.": "Na-undo na ito.",
  "This payment was already checked.": "Nasuri na ang bayad na ito.",
  "The customer has already used these on a reward. Undo the reward first.": "Nagamit na ito ng customer sa isang reward. I-undo muna ang reward.",
  "These have already expired.": "Nag-expire na ang mga ito.",
  "This entry can't be undone.": "Hindi na ito ma-undo.",
  "This code has expired. Ask the customer to open their card again.": "Expired na ang code. Pabuksan ulit sa customer ang card niya.",
  "Card not found.": "Hindi makita ang card.",
  "Please agree to the Terms and Privacy notice.": "Pumayag muna sa Terms at Privacy notice.",
  "No card uses this number.": "Walang card na gumagamit ng numerong ito.",
  "This card belongs to a different shop.": "Sa ibang tindahan ang card na ito.",
  "This is not a loyalty card code.": "Hindi ito code ng loyalty card.",
  "That code didn't work. Check the time on your phone and try the newest code.": "Hindi gumana ang code. Tingnan ang oras sa phone mo at gamitin ang pinakabagong code.",
  "This email already has an account. Sign in instead.": "May account na ang email na ito. Mag-sign in na lang.",
  "Attach a screenshot of your receipt.": "Mag-attach ng screenshot ng resibo mo.",
  "Choose a picture first.": "Pumili muna ng larawan.",
  "Your plan doesn't include this. See the Plan page.": "Hindi ito kasama sa plan mo. Tingnan ang Plan page.",
  "This shop isn't taking reviews right now.": "Hindi muna tumatanggap ng reviews ang tindahang ito.",
  "Add-ons go on top of a paid plan. Choose a plan first.": "Idinadagdag ang add-ons sa bayad na plan. Pumili muna ng plan.",
  "One of those add-ons isn't available for this plan. Refresh the page and choose again.": "Hindi available sa plan na ito ang isa sa mga add-on. I-refresh ang page at pumili ulit.",
  "Choose at least one add-on.": "Pumili ng kahit isang add-on.",
  "Please refresh the page.": "Paki-refresh ang page.",
  "This shop's plan has ended or changed, so the add-on has nothing to go on. Reject this payment, or sort out the plan first.": "Tapos na o nagbago ang plan ng tindahan, kaya walang mapaglalagyan ang add-on. Tanggihan ang bayad, o ayusin muna ang plan.",
  "Choose a plan.": "Pumili ng plan.",
  "Enter the reference number from your receipt.": "Ilagay ang reference number mula sa resibo mo.",
  "Enter what you count, such as kg or cup.": "Ilagay kung ano ang binibilang mo, gaya ng kg o cup.",
  "The amount needed must be more than zero.": "Dapat higit sa zero ang kailangan.",
  "The approval limit must be at least the amount needed for one.": "Ang limit bago kailangan ng manager ay dapat hindi bababa sa kailangan para sa isa.",
  "The bonus must be between 1 and 10 times.": "Ang bonus ay dapat mula 1 hanggang 10 beses.",
  "That invite code isn't right. Ask Konek+ for one.": "Mali ang invite code. Humingi sa Konek+.",
  "Please start this action again.": "Pakiulit ang ginagawa mo.",
  "Keep at least one reward. Add the new one first, then remove this.": "Dapat may kahit isang reward. Idagdag muna ang bago, saka tanggalin ito.",
  "A manager needs to approve this.": "Kailangan itong aprubahan ng manager.",
  "This card was used a short while ago. A manager can approve it.": "Kagagamit lang ng card na ito. Puwede itong aprubahan ng manager.",
  "This is above your shop's limit. A manager can approve it.": "Lampas ito sa limit ng tindahan. Puwede itong aprubahan ng manager.",
  "This number already has a card here. Ask the staff to move it to this phone.": "May card na ang numerong ito dito. Pakisabi sa staff na ilipat ito sa phone na ito.",
  "This phone is not connected to a shop.": "Hindi pa nakakonekta sa tindahan ang phone na ito.",
  "This shop has not set up its rewards yet.": "Hindi pa naka-set up ang rewards ng tindahang ito.",
  "That person isn't in this shop.": "Wala ang taong iyan sa tindahang ito.",
  "That phone is already disconnected.": "Naka-disconnect na ang phone na iyan.",
  "Choose a JPG, PNG or WebP picture.": "Pumili ng JPG, PNG o WebP na larawan.",
  "We couldn't read that picture. Try another one.": "Hindi namin mabasa ang larawan. Sumubok ng iba.",
  "This pairing code was already used or has expired.": "Nagamit na o expired na ang pairing code na ito.",
  "This reference number was already sent. If you think that's a mistake, contact Konek+.": "Naipadala na ang reference number na ito. Kung sa tingin mo ay mali ito, kontakin ang Konek+.",
  "We're still checking your last payment. You'll see the result here.": "Sinusuri pa namin ang huling bayad mo. Makikita mo ang resulta dito.",
  "That payment method isn't open yet.": "Hindi pa bukas ang paraan ng pagbabayad na iyan.",
  "Enter a Philippine mobile number, like 0917 555 0142.": "Maglagay ng mobile number sa Pilipinas, gaya ng 0917 555 0142.",
  "The PIN must be 4 digits.": "Dapat 4 na numero ang PIN.",
  "Wrong PIN.": "Mali ang PIN.",
  "This shop can't accept new cards right now. Please ask the staff.": "Hindi pa makatanggap ng bagong card ang tindahan ngayon. Pakitanong sa staff.",
  "Stamps are paused because this shop's plan has ended. The owner can renew it. Customers can still claim rewards they already have.": "Naka-pause ang stamps dahil tapos na ang plan ng tindahan. Puwede itong i-renew ng may-ari. Puwede pa ring i-claim ng customers ang rewards na meron na sila.",
  "Too many tries. Please wait a few minutes.": "Sobrang dami ng subok. Maghintay ng ilang minuto.",
  "Enter a reason.": "Maglagay ng dahilan.",
  "This code was already used or has expired. Ask the staff for a new one.": "Nagamit na o expired na ang code. Humingi ng bago sa staff.",
  "This reward is no longer available.": "Wala na ang reward na ito.",
  "This shop was not found.": "Hindi makita ang tindahan.",
  "This shop is paused by Konek+. The owner can contact Konek+ to sort it out.": "Naka-pause ng Konek+ ang tindahang ito. Puwedeng kontakin ng may-ari ang Konek+.",
  "This shop isn't giving out new cards right now.": "Hindi muna nagbibigay ng bagong card ang tindahang ito.",
  "That email and password don't match an account.": "Hindi tugma ang email at password sa kahit anong account.",
  "Please try a slightly different shop name.": "Subukan ang medyo ibang pangalan ng tindahan.",
  "Please sign in again.": "Mag-sign in ulit.",
  "That picture is too large. Choose one under 5 MB.": "Masyadong malaki ang larawan. Pumili ng mas maliit sa 5 MB.",
  "Choose a stronger password.": "Pumili ng mas matibay na password.",
  "Something went wrong. Please try again.": "Nagka-problema. Pakisubukan ulit.",
  "Please check the form.": "Pakitingnan ang form.",
  "Enter a name.": "Maglagay ng pangalan.",
  "Name the phone, such as Counter phone.": "Pangalanan ang phone, gaya ng Counter phone.",
  "Type at least 2 letters or the last 4 digits.": "Mag-type ng kahit 2 letra o ang huling 4 na numero.",
};
const patterns: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^That is not enough to earn a (stamp|point)\.$/, (m) => `Kulang pa ito para sa isang ${m[1]}.`],
  [/^This reward needs (\d+)\. The card has (\d+)\.$/, (m) => `Kailangan ng reward na ito ang ${m[1]}. ${m[2]} lang ang nasa card.`],
  [/^Your plan allows up to (\d+) staff\. Remove someone or upgrade on the Plan page\.$/, (m) => `Hanggang ${m[1]} staff ang plan mo. Magtanggal ng tao o mag-upgrade sa Plan page.`],
  [/^Enter a number with up to (\d+) decimals\.$/, (m) => `Maglagay ng numero na may hanggang ${m[1]} decimal.`],
  [/^Too many wrong tries\. Try again in (\d+) minutes\.$/, (m) => `Sobrang daming maling subok. Subukan ulit pagkalipas ng ${m[1]} minuto.`],
];

export function translateError(message: string, lang: Lang): string {
  if (lang === "en") return message;
  if (fil[message]) return fil[message];
  for (const [re, make] of patterns) {
    const m = re.exec(message);
    if (m) return make(m);
  }
  return message;
}
