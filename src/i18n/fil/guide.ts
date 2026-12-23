import type { help as enHelp, home as enHome, tour as enTour } from "../en/guide";

export const home: typeof enHome = {
  title: "Piliin kung alin ka",
  customer: { title: "May loyalty card ako", text: "Tingnan ang stamps, points at rewards mo." },
  staff: { title: "Nagtatrabaho ako sa counter", text: "Magbigay ng stamps at rewards sa customers." },
  owner: { title: "May tindahan ako", text: "I-set up ang card, rewards at team mo." },
  sample: "Subukan ang sample shops (sa computer na ito lang)",
  howTitle: "Paano ito gumagana",
  how: ["I-scan ang QR code sa counter ng tindahan.", "Ilagay ang pangalan at mobile number mo. Bubukas agad ang card mo.", "Ipakita ang QR code ng card mo tuwing bibili para makaipon ng stamps."],
};

export const help: typeof enHelp = {
  title: "Tulong",
  text: "Maiikling sagot sa mga madalas itanong. Pindutin ang tanong para buksan.",
  tour: "Ituro sa akin",
  roles: { customer: "Customers", staff: "Staff sa counter", owner: "May-ari ng tindahan", admin: "Konek+ admin" },
  customer: [
    ["Paano ako makakakuha ng card?", "I-scan gamit ang camera ng phone ang QR code sa poster sa counter. Ilagay ang pangalan at numero mo, at bubukas agad ang card mo. Walang app na kailangang i-install."],
    ["Paano ako makakaipon ng stamps?", "Buksan ang card mo at ipakita ang QR code sa staff. I-scan nila ito at lalabas ang stamp sa card mo nang kusa."],
    ["Nasaan ang mga card ko?", "Buksan ang site na ito at pindutin ang \"May loyalty card ako\", o idagdag ito sa home screen mula sa menu ng browser para isang pindot lang."],
    ["Paano ko kukunin ang reward?", "Kapag handa na ang reward, may berdeng Handa na. Sabihin sa staff na gusto mo itong kunin; ibibigay nila mula sa counter phone."],
    ["Nagpalit o nawala ang phone ko", "Ligtas ang stamps mo. Pumunta sa tindahan at sabihin sa staff na ilipat ang card mo. May ipapakita silang QR code na i-scan mo gamit ang bagong phone."],
    ["Sino ang nakakakita ng numero ko?", "Ang tindahan lang na sinalihan mo. Huling 4 na numero lang ang nakikita ng staff. Pindutin ang Privacy sa ibaba ng kahit anong page para mabasa kung paano ginagamit ang data mo."],
    ["Paano itigil ang offer texts?", "Buksan ang card mo at mag-scroll sa Ang detalye mo at privacy. Pindutin ang I-off sa tabi ng Offer texts. Hindi maaapektuhan ang stamps mo."],
    ["Paano mag-review ng tindahan?", "Pagkatapos ng una mong bisita, buksan ang card mo at hanapin ang I-rate ang bisita mo. Piliin ang bituin, magdagdag ng ilang salita kung gusto mo, at i-post. Inaaprubahan muna ito ng tindahan bago ipakita, kasama ang pangalan mo at unang letra ng apelyido."],
    ["Paano burahin ang card ko?", "Buksan ang card at pindutin ang Tanggalin ang card na ito sa ibaba. Mabubura sa tindahang iyon ang pangalan at numero mo. Mawawala ang stamps mo roon, kaya kunin muna ang reward na handa na."],
  ],
  staff: [
    ["Paano magbigay ng stamp?", "Pindutin ang I-scan ang QR ng customer at itapat ang camera sa card ng customer. Saka pindutin ang malaking Magdagdag ng stamp."],
    ["Hindi maipakita ng customer ang QR code", "Gamitin ang search: i-type ang pangalan o huling 4 na numero ng mobile niya, saka pindutin ang pangalan."],
    ["Paano magbigay ng reward?", "Buksan ang customer. May dilaw na banner sa bawat reward na handa na. Pindutin ang Ibigay, saka kumpirmahin."],
    ["Nagkamali ako", "Puwedeng i-undo ng manager ang huling ilang entry sa Ayusin ang mali sa screen ng customer. Piliin ang dahilan at kumpirmahin."],
    ["Iba na ang nasa counter", "Pindutin ang Palitan ang tao sa itaas at piliin ang pangalan mo, saka ilagay ang sarili mong PIN."],
    ["Hindi pa sumasali ang customer", "Pindutin ang Ipakita ang join QR. I-scan ito ng customer gamit ang camera para makakuha ng card."],
  ],
  owner: [
    ["Paano sasali ang customers?", "I-print ang counter poster mula sa Home at ilagay kung saan nagbabayad ang customers. I-scan nila ang QR code para makakuha ng card."],
    ["Paano ikonekta ang counter phone?", "Pumunta sa Team, idagdag ang bawat tao na may 4-digit PIN, saka pindutin ang Ikonekta ang phone at i-scan ang code gamit ang counter phone."],
    ["Paano baguhin ang naiipon ng customers?", "Pumunta sa Rewards. Piliin kung paano sila makakaipon at idagdag ang rewards na puwede nilang kunin. Ang mga bagong bisita ang gagamit ng bagong settings."],
    ["Paano maghanap ng customer?", "Gamitin ang Hanapin ang customer sa itaas ng kahit anong page. I-type ang pangalan o ilang numero ng mobile niya."],
    ["Paano pabalikin ang mga matagal nang hindi bumibisita?", "Sa Customers, pindutin ang Wala nang 30+ araw. May Text button ang mga pumayag sa offers na magbubukas ng handang mensahe."],
    ["Paano magbayad para sa plan?", "Buksan ang Plan, ipadala ang halaga sa GCash o bank transfer, saka sagutan ang form gamit ang reference number at screenshot."],
    ["Paano gumagana ang reviews?", "Puwedeng mag-review ang customers pagkatapos bumisita. Naghihintay ang mga bagong review sa Reviews hanggang pindutin mo ang Ipakita. Lumalabas ang mga ipinapakita sa join page at public reviews page mo, na puwede mong i-share."],
    ["Gustong magpabura ng customer", "Hanapin ang customer, buksan, at pindutin ang Tanggalin ang customer sa ilalim ng Privacy. Mabubura ang pangalan at numero niya; mananatili ang mga bisita niya sa totals mo nang walang pangalan."],
    ["Ano ang dapat kong gawin tungkol sa privacy?", "Gamitin lang ang detalye ng customers para sa loyalty card mo. I-text lang ang mga pumayag sa offers, at tumigil kapag hiniling. Tulungan ang customers na gustong makita, itama o burahin ang detalye nila. Nasa Terms page ang iba pa."],
  ],
  admin: [
    ["Ano ang unang gagawin araw-araw?", "Buksan ang Overview. Nasa Kailangan mong tingnan ang mga bayad na susuriin at mga tindahang kailangang paalalahanan, bawat isa may isang button."],
    ["Paano aprubahan ang bayad?", "Buksan ang Payments, ikumpara ang resibo sa GCash o bank app mo, saka pindutin ang Aprubahan. Agad na mag-a-update ang plan ng tindahan."],
    ["Makikita ko ba ang customers ng tindahan?", "Bilang lang, at isang customer sa bawat paghanap gamit ang eksaktong numero at dahilan. Nase-save sa admin log ang bawat paghanap."],
    ["Paano i-pause ang tindahan?", "Buksan ang tindahan, pindutin ang I-pause at ilagay ang dahilan. Hindi makakapagdagdag ng stamps ang staff hanggang i-resume mo. Mananatili sa customers ang mga card nila."],
  ],
};

export const tour: typeof enTour = {
  customer: [
    { title: "Ito ang card mo", text: "Dito makikita ang stamps o points mo. Kusa itong nag-a-update habang bukas." },
    { title: "Ipakita ang QR code na ito", text: "Tuwing bibisita, ipakita ito sa staff. I-scan nila para madagdagan ang stamps mo." },
    { title: "Ang rewards mo", text: "Tingnan kung ano ang makukuha mo at ilan pa ang kailangan. Nagiging berde ang handa na." },
    { title: "Ang mga bisita mo", text: "Nakalista dito ang bawat stamp at reward, pinakabago sa itaas." },
    { title: "Lahat ng card mo", text: "Pindutin ito para makita ang mga card mo sa ibang tindahan." },
    { title: "Kailangan ng tulong?", text: "Pindutin ang Tulong kahit kailan para makita ulit ang gabay na ito." },
  ],
  staff: [
    { title: "I-scan ang card ng customer", text: "Pindutin ito at itapat ang camera sa QR code sa phone ng customer." },
    { title: "O hanapin", text: "Walang QR code? I-type ang pangalan o huling 4 na numero ng mobile ng customer." },
    { title: "Ngayong araw sa counter", text: "Ang stamps mo ngayon at ang mga huling customer mo. Pindutin para buksan ulit." },
    { title: "Bagong customer?", text: "Ipakita ang join QR code. I-scan nila gamit ang camera para makakuha ng card." },
    { title: "Palitan ang tao", text: "Palitan ng shift? Pindutin ito para sariling PIN ang gamit ng bawat isa." },
    { title: "Kailangan ng tulong?", text: "Pindutin ang Tulong kahit kailan para makita ulit ang gabay na ito." },
  ],
  owner: [
    { title: "Ang tindahan mo sa isang tingin", text: "Mga bisita ngayon at ngayong buwan, rewards na naibigay at customers na may card." },
    { title: "Mabilisang gawain", text: "Ang madalas gawin ng may-ari: i-print ang poster, magdagdag ng staff, ikonekta ang phone." },
    { title: "Hanapin ang customer", text: "I-type ang pangalan o numero sa kahit anong page para buksan ang customer." },
    { title: "Customers", text: "Lahat ng may card. Tingnan kung sino ang matagal nang wala at imbitahan silang bumalik." },
    { title: "Rewards", text: "Piliin kung paano makakaipon ang customers at ano ang makukuha nila." },
    { title: "Disenyo ng card", text: "Pumili ng disenyo, kulay, logo at larawan para sa card mo." },
    { title: "Team", text: "Idagdag ang staff mo na may PIN at ikonekta ang counter phone." },
    { title: "Plan", text: "Tingnan ang plan mo at magbayad sa GCash o bank transfer." },
    { title: "Kailangan ng tulong?", text: "Pindutin ang Tulong kahit kailan para makita ulit ang gabay na ito." },
  ],
  admin: [
    { title: "Kailangan mong tingnan", text: "Mga bayad na susuriin at mga tindahang kailangang paalalahanan. May isang button ang bawat isa." },
    { title: "Hanapin", text: "Maghanap ng tindahan ayon sa pangalan, address o email ng may-ari." },
    { title: "Mga tindahan", text: "Lahat ng tindahan, kasama ang plan, customers at huling bisita." },
    { title: "Mga bayad", text: "Suriin ang mga resibo at aprubahan o tanggihan ang mga bayad." },
    { title: "Admin log", text: "Bawat ginawa ng admin, kasama ang dahilan." },
    { title: "Settings", text: "Ang GCash at bank details kung saan nagbabayad ang mga may-ari." },
    { title: "Kailangan ng tulong?", text: "Pindutin ang Tulong kahit kailan para makita ulit ang gabay na ito." },
  ],
};
