import { brand, legal as facts } from "@/config/brand";
import { GRACE_DAYS, STAMP_GRACE_DAYS, TRIAL_DAYS } from "@/config/plan-rules";
import type { legal as en, LegalDoc } from "../en/legal";

const b = brand.name;
const years = facts.retentionYears;

const page: (typeof en)["page"] = {
  updated: (date, version) => `Huling binago ${date} · Bersyon ${version}`,
  draft: "Draft. Kailangan pa itong suriin ng abogado at lagyan ng detalye ng kumpanya bago ang public launch.",
  summaryTitle: "Sa madaling salita",
  contents: "Nasa page na ito",
  details: "Ang buong detalye",
  forShop: (shop) => `Sumasali ka sa ${shop}. Ang ${shop} ang nagpapatakbo ng loyalty card na ito at responsable sa mga detalye ng card mo. Ang ${b} ang nagpapatakbo ng system para sa kanila.`,
  contact: { title: "Makipag-ugnayan sa amin", company: "Kumpanya", address: "Address", email: "Email", dpo: "Data Protection Officer", regulator: "National Privacy Commission" },
  links: { label: "Tungkol sa serbisyo", privacy: "Privacy", terms: "Terms", help: "Tulong" },
};

const privacy: LegalDoc = {
  title: "Privacy notice",
  intro: `Paano kinokolekta, ginagamit at pinoprotektahan ng ${b} at ng mga tindahang gumagamit nito ang personal data mo.`,
  summary: [
    ["shop", "Pag-aari ng tindahang sinalihan mo ang card mo. Ang tindahang iyon lang ang nakakakita ng pangalan at numero mo. Hindi ito nakikita ng ibang tindahan."],
    ["card", "Ang kailangan lang ng card ang itinatago namin: pangalan, mobile number, at mga bisita at rewards mo sa tindahang iyon."],
    ["text", "Hindi required ang offer texts. Puwede mo itong i-on o i-off sa card mo kahit kailan."],
    ["lock", "Hindi namin ibinebenta ang data mo. Walang ads at walang tracking cookies."],
    ["star", "Hindi required ang reviews. Kapag inaprubahan ng tindahan, mababasa ito ng kahit sino, kasama ang pangalan mo at unang letra ng apelyido."],
    ["x", `Puwede mong tanggalin ang card mo nang mag-isa. Kusang binubura ang mga card na walang bisita sa loob ng ${years} taon.`],
    ["admin", "May mga karapatan ka sa ilalim ng Data Privacy Act of 2012. Magtanong sa tindahan o sa amin, o pumunta sa National Privacy Commission."],
  ],
  sections: [
    {
      id: "who", title: "Sino kami at sino ang responsable", body: [
        `Ang ${b} ay digital loyalty card service na pinapatakbo ng ${facts.company}, ${facts.address} ("kami").`,
        "Dalawang uri ng data, dalawang uri ng responsibilidad:",
        { list: [
          "Detalye ng card ng customer: ang tindahang sinalihan mo ang personal information controller. Sila ang nagpapasya kung bakit at paano ginagamit ang detalye ng card mo. Kami ang kanilang personal information processor: iniimbak at ginagamit lang namin ang mga ito para patakbuhin ang card ng tindahan, ayon sa utos nila at sa aming Terms.",
          "Account ng may-ari ng tindahan, mga bayad at ang website na ito: kami ang personal information controller.",
        ] },
        "Sinusunod ng notice na ito ang Data Privacy Act of 2012 (Republic Act No. 10173), ang Implementing Rules and Regulations nito, at ang mga patakaran ng National Privacy Commission.",
      ],
    },
    {
      id: "collect", title: "Ano ang kinokolekta namin", body: [
        { table: { head: ["Mula kanino", "Ano", "Paano namin nakukuha"], rows: [
          ["Customers", "Pangalan at mobile number. Mga bisita, stamps, points at rewards na nakuha mo, ang halaga o dami na inilagay ng staff, ang petsa, oras at branch, at kung sinong staff ang nag-serve sa iyo. Kung pumayag ka sa offer texts, at sa anong bersyon ng notice na ito. Kung sumulat ka ng review: ang bituin, ang isinulat mo at ang pangalang ipinapakita.", "Mula sa iyo pagsali mo o pagsulat ng review, at mula sa staff ng tindahan sa bawat bisita"],
          ["May-ari ng tindahan", "Email address at password (naka-scramble sa aming sign-in provider). Pangalan, uri, logo, litrato at reward settings ng tindahan. Para sa bayad: paraan, reference number, halaga at screenshot ng resibo.", "Mula sa may-ari"],
          ["Staff sa counter", "Pangalan, role, 4-digit PIN (naka-scramble), mga counter phone na ginagamit nila, at ang ginagawa nila sa counter.", "Mula sa may-ari ng tindahan"],
          ["Lahat", "Cookies (tingnan ang Cookies sa ibaba). Ang internet (IP) address mo, para pigilan ang pang-aabuso, na nasa panandaliang logs ng hosting provider namin. Uri ng browser mo.", "Mula sa browser mo"],
        ] } },
        "Hindi namin hinihingi ang birthday, address ng bahay, ID o lokasyon mo, at hindi namin binabasa ang contacts mo. Ginagamit lang ang camera para mag-scan ng QR code sa sarili mong phone. Walang litratong sine-save.",
      ],
    },
    {
      id: "why", title: "Bakit namin ito ginagamit, at ang legal na batayan", body: [
        { table: { head: ["Ginagawa namin", "Legal na batayan"], rows: [
          ["Patakbuhin ang loyalty card mo: ipakita ang stamps at rewards mo, at hayaang mahanap ng staff ang card mo", "Ang pahintulot mo pagsali, at para maibigay ang card na sinalihan mo"],
          ["Ilipat ang card mo sa bagong phone matapos tiyakin ng staff kung sino ka", "Para maibigay ang card, at ang lehitimong interes naming pigilan ang ibang tao na kunin ito"],
          ["Hayaang i-text ka ng tindahan tungkol sa offers", "Ang hiwalay at hindi required mong pahintulot"],
          ["Ipakita ang review mo sa public pages ng tindahan", "Ang pahintulot mo, kapag ipinost mo ito"],
          ["Pigilan ang daya at pang-aabuso: pag-lock ng PIN, limitasyon sa pagsubok, activity logs, pag-undo ng mali na may dahilan", "Lehitimong interes na panatilihing tapat ang cards at stamps"],
          ["Ipakita sa tindahan ang simpleng totals, gaya ng mga bisita at customers na bumalik", "Para maibigay ang card program sa tindahan"],
          ["Patakbuhin ang account ng owners, plans at bayad", "Ang kontrata namin sa may-ari ng tindahan"],
          ["Itago ang record ng bayad at sagutin ang legal na hiling ng awtoridad", "Obligasyon sa batas"],
        ] } },
        "Hindi namin ginagamit ang data mo para sa automated na desisyon tungkol sa iyo, profiling o advertising, o para mag-train ng AI.",
      ],
    },
    {
      id: "offers", title: "Offer texts", body: [
        "Hindi required ang offer texts. Naka-off ito maliban kung i-tsek mo ang box pagsali mo.",
        "Kung pumayag ka, puwede kang i-text ng tindahan tungkol sa offers, halimbawa kapag matagal ka nang hindi bumibisita. Sa sarili nilang phone ito ipinapadala. Hindi kami nagpapadala ng text, at hindi namin ibinibigay ang numero mo sa advertisers.",
        "Para itigil, buksan ang card mo at i-off ang Offer texts, o sabihin sa tindahan. Hindi maaapektuhan ang stamps mo.",
      ],
    },
    {
      id: "reviews", title: "Reviews", body: [
        "Hindi required ang pagsulat ng review, at magagawa mo lang ito pagkatapos ng totoong bisita.",
        "Kapag inaprubahan ito ng tindahan, makikita ng kahit sino ang bituin, ang isinulat mo, ang buwan, at ang pangalan mo kasama ang unang letra ng apelyido, halimbawa Ana R. Hindi kailanman ipinapakita ang numero mo. Puwedeng piliin ng tindahan na hindi ipakita ang review.",
        "Puwede mong i-edit o burahin ang review mo sa card mo kahit kailan. Nabubura rin ito kapag tinanggal ang card mo. Huwag maglagay ng numero ng phone o ibang personal na detalye sa review.",
      ],
    },
    {
      id: "share", title: "Sino ang nakakakita ng data mo", body: [
        { list: [
          "Ang tindahang sinalihan mo at ang may-ari nito: pangalan, buong numero, mga bisita at rewards mo, para patakbuhin ang card.",
          "Ang staff sa counter: pangalan mo at huling 4 na numero lang ng mobile mo.",
          `Support staff ng ${b}: kapag kailangan lang para tulungan ang tindahan o ikaw, isang customer bawat paghanap. Kailangan ng dahilan sa bawat paghanap at naka-log ito.`,
          "Ang mga service provider namin (tingnan ang Saan iniimbak ang data mo), na nagpapatakbo ng system para sa amin sa ilalim ng kontratang nag-uutos na protektahan ito.",
          "Mga awtoridad o korte, kapag hinihingi lang ng batas.",
          "Kahit sino: ang review na isinulat mo, kapag inaprubahan na ng tindahan.",
        ] },
        `Hindi nakikita ng ibang tindahan sa ${b} ang detalye mo, kahit may card ka sa ilang tindahan. Hindi kami nagbebenta o nagpapaupa ng personal data.`,
      ],
    },
    {
      id: "where", title: "Saan iniimbak ang data mo", body: [
        "Nasa mga provider na ito ang data mo, sa Singapore:",
        { table: { head: ["Provider", "Ginagawa nito", "Lokasyon"], rows: facts.hosting.map((h) => [h.name, h.role.fil, h.where]) } },
        "Pinapayagan ng Data Privacy Act na itago ang data sa labas ng Pilipinas basta protektado ito. Kami pa rin ang responsable rito, pumipili kami ng provider na may matibay na seguridad, at may kontrata silang protektahan ito.",
      ],
    },
    {
      id: "keep", title: "Gaano katagal namin ito itinatago", body: [
        { table: { head: ["Data", "Gaano katagal"], rows: [
          ["Ang card mo (pangalan at numero)", `Hanggang tanggalin mo o ng tindahan, o ${years} taon matapos ang huli mong bisita o reward, alinman ang mauna. Saka binubura ang pangalan at numero mo.`],
          ["Mga bisita sa natanggal na card", "Itinatago nang walang pangalan o numero mo, para tama pa rin ang totals ng tindahan. Hindi na ito maiuugnay sa iyo."],
          ["Mga pinili mo sa offer texts at privacy", "Habang may card, bilang patunay ng pinayagan mo."],
          ["Ang review mo", "Hanggang burahin mo ito, o tanggalin ang card mo."],
          ["Sign-in ng card sa phone na ito (cookie)", `Hanggang ${facts.walletCookieDays} araw, mga 13 buwan.`],
          ["Account ng owners, settings ng tindahan at activity logs", "Habang bukas ang account ng tindahan. Pagsara nito, binubura namin, maliban sa record na kailangang itago ayon sa batas."],
          ["Record ng bayad at screenshot ng resibo", "Hangga't hinihingi ng batas sa buwis at accounting."],
          ["Internet address na ginagamit para pigilan ang pang-aabuso", "Naka-scramble, 1 araw."],
        ] } },
      ],
    },
    {
      id: "protect", title: "Paano namin ito pinoprotektahan", body: [
        { list: [
          "Naka-encrypt (HTTPS) ang bawat koneksyon sa pagitan ng phone mo at namin.",
          "Ang database mismo ang naghihiwalay sa data ng bawat tindahan, hindi lang ang app, kaya hindi kailanman mababasa ng isang tindahan ang sa iba.",
          "Naka-scramble (hashed) ang PINs, sign-in ng card at recovery codes, hindi plain text.",
          "Ang may-ari lang ang makakakonekta ng counter phone, at naka-lock ang PIN matapos ang 5 maling subok.",
          "Kailangan ng admin accounts ng ikalawang hakbang sa sign-in gamit ang authenticator app.",
          "Naka-log ang paglipat ng card, pag-undo ng stamp, pagtanggal ng customer, pag-download ng customer list at bawat paghanap ng admin.",
          "Admins lang namin ang makakabukas ng resibo ng bayad.",
        ] },
        "Walang system na perpektong ligtas. Kung may mangyaring problema, tingnan ang Data breaches sa ibaba.",
      ],
    },
    {
      id: "cookies", title: "Cookies", body: [
        "Ang cookies lang na kailangan para gumana ang app ang ginagamit namin. Walang advertising, analytics o tracking cookies, at walang third-party trackers, kaya walang kailangang i-off.",
        { table: { head: ["Cookie", "Ginagawa nito", "Gaano katagal"], rows: [
          ["konek_wallet", "Itinatago ang mga card mo sa phone na ito, walang password", `${facts.walletCookieDays} araw`],
          ["konek_device", "Tanda ng counter phone na ikinonekta ng may-ari", "400 araw"],
          ["konek_staff", "Pinapanatiling naka-sign in ang staff sa counter", "12 oras"],
          ["konek_owner, sb-…", "Pinapanatiling naka-sign in ang may-ari (ang sb- cookies ay mula sa sign-in provider namin, Supabase)", "12 oras"],
          ["konek_admin", `Pinapanatiling naka-sign in ang admin ng ${b}`, "8 oras"],
          ["lang", "Tinatandaan kung English o Filipino", "1 taon"],
        ] } },
        "Kapag binura mo ang cookies ng browser, matatanggal ang mga card mo sa phone na ito. Ligtas ang stamps mo: sabihin sa staff ng tindahan na ilipat ulit ang card mo.",
      ],
    },
    {
      id: "rights", title: "Ang mga karapatan mo at paano gamitin", body: [
        { table: { head: ["Karapatan mo", "Paano gamitin"], rows: [
          ["Malaman", "Ang notice na ito. Magtanong sa amin o sa tindahan kung may hindi malinaw."],
          ["Makita ang data mo", "Makikita sa card mo ang pangalan, numero at mga bisita mo sa Ang detalye mo. Humingi ng buong kopya sa tindahan o sa amin."],
          ["Itama ito", "Sabihin sa staff o may-ari ng tindahan."],
          ["Tumutol, o bawiin ang pahintulot", "I-off ang Offer texts sa card mo. Para tuluyang itigil ang card, tanggalin ito."],
          ["Ipabura o ipa-block", "Pindutin ang Tanggalin ang card na ito sa card mo, o sabihin sa tindahan o sa amin."],
          ["Data portability", "Humingi sa tindahan ng kopya sa karaniwang format. Puwedeng i-download ng owners ang customer list nila bilang spreadsheet."],
          ["Danyos", "Kung napinsala ka dahil sa mali o labag sa batas na paggamit ng data mo, puwede kang humingi ng danyos."],
          ["Magreklamo", "Sa National Privacy Commission (privacy.gov.ph). Sabihin din sa amin para maayos namin."],
        ] } },
        "Ang tindahan ang responsable sa card mo, kaya puwede naming ipasa sa kanila ang hiling mo at tulungan silang sumagot. Baka hingin muna naming patunayan kung sino ka, para walang ibang makakita o makabura ng card mo. Sumasagot kami sa loob ng 30 araw.",
        "Puwedeng gamitin ng mga legal na tagapagmana ng pumanaw na customer ang mga karapatang ito para sa kanya.",
      ],
    },
    {
      id: "children", title: "Mga bata", body: [
        "Ang customers na wala pang 18 ay dapat magpaalam muna sa magulang o guardian bago sumali. Ang magulang o guardian na gustong ipatanggal ang card ng anak ay puwedeng magsabi sa tindahan o sa amin.",
      ],
    },
    {
      id: "breach", title: "Data breaches", body: [
        "Kung may breach na naglalagay sa data mo sa tunay na panganib, kami at ang tindahan ay magsasabi sa National Privacy Commission at sa mga apektado sa loob ng 72 oras mula nang malaman namin, ayon sa batas, at ipapaliwanag namin ang ginagawa namin.",
      ],
    },
    {
      id: "changes", title: "Mga pagbabago sa notice na ito", body: [
        `Ito ang bersyon ${facts.noticeVersion}. Kapag binago namin ito, ia-update namin ang petsa sa itaas. Kung malaki ang epekto ng pagbabago sa paggamit ng data mo, sasabihin namin sa card mo at hihingi ulit kami ng pahintulot kung kailangan ng batas.`,
      ],
    },
    {
      id: "contact", title: "Makipag-ugnayan sa amin", body: [
        "Para sa anumang tanong o hiling tungkol sa privacy, kontakin ang aming Data Protection Officer gamit ang detalye sa ibaba. Puwede mo ring kontakin ang National Privacy Commission sa privacy.gov.ph.",
      ],
    },
  ],
};

const terms: LegalDoc = {
  title: "Terms of Service",
  intro: `Ang mga patakaran sa paggamit ng ${b}, para sa customers at sa mga tindahan.`,
  summary: [
    ["card", "Libre ang card para sa customers. Nagbabayad ang mga tindahan para sa plan."],
    ["gift", "Ang bawat tindahan ang nagtatakda at nagbibigay ng rewards, hindi kami."],
    ["lock", "Sa mga tindahan ang customer list nila. Pinapatakbo lang namin ito, at hindi namin ibinebenta."],
    ["plan", `Binabayaran ang plans sa GCash o bank transfer. Pagkatapos ng plan, may ${GRACE_DAYS} araw pa, saka Free plan.`],
    ["warn", "Maging patas: walang pekeng stamps, spam o pagtatangkang manghimasok."],
    ["x", "Puwede kang umalis kahit kailan. Puwedeng tanggalin ng customers ang card nang mag-isa."],
  ],
  sections: [
    {
      id: "about", title: "Tungkol sa terms na ito", body: [
        `Ang terms na ito ay kasunduan mo at ng ${facts.company} sa paggamit ng ${b}. Sa paggamit nito, pumapayag ka rito. Kung hindi ka pumapayag, huwag gamitin ang serbisyo.`,
        "Ipinapaliwanag ng aming Privacy notice kung paano hinahawakan ang personal data, at bahagi ito ng terms na ito.",
      ],
    },
    {
      id: "who", title: "Sino ang puwedeng gumamit", body: [
        { list: [
          "Customers: libre ang card. Kailangan mo ng Philippine mobile number. Kung wala ka pang 18, magpaalam muna sa magulang o guardian.",
          "May-ari ng tindahan: dapat 18 pataas ka at may karapatang pumayag para sa negosyo mo. Habang pilot pa, kailangan mo rin ng invite code.",
          "Ingatan ang password, PINs at counter phones mo. Ikaw ang responsable sa ginagawa gamit ang mga ito.",
        ] },
      ],
    },
    {
      id: "rewards", title: "Pangako ng tindahan ang rewards", body: [
        `Ang bawat tindahan ang nagtatakda ng sariling stamps, points, levels at rewards, at sila ang nagbibigay ng rewards. Ang ${b} ang nagbibigay ng card system, hindi ng rewards.`,
        "Puwedeng baguhin ng tindahan ang program nito. Mananatili ang stamps at points na naipon na, maliban kung mag-expire ayon sa patakaran ng tindahan. Walang cash value ang rewards at hindi puwedeng ibenta o ilipat sa ibang tao o tindahan, maliban kung payagan ng tindahan.",
        `Kapag nagsara ang tindahan o tumigil sa paggamit ng ${b}, matatapos ang rewards nito. Sa tindahan itanong ang tungkol sa reward.`,
      ],
    },
    {
      id: "shops", title: "Ang pinapayagan ng mga tindahan", body: [
        { list: [
          "Ibigay nang tapat ang rewards, ayon sa nakikita sa card.",
          "Gamitin lang ang data ng customers para patakbuhin ang loyalty program mo, at panatilihin itong kumpidensyal.",
          "I-text lang ang customers na pumayag sa offers, at tumigil kapag hiniling nila.",
          "Tulungan ang customers na gustong makita, itama o ipabura ang data nila. Gamitin ang Tanggalin ang customer para sa pagbura.",
          "Aprubahan o itago nang patas ang reviews, at huwag kailanman magbigay ng reward kapalit ng magandang review.",
          "Sabihin agad sa amin kung sa tingin mo ay nawala, na-leak o naabuso ang data ng customers.",
          "Siguraduhing sariling PIN ang gamit ng bawat staff at sumusunod sila sa terms na ito.",
        ] },
      ],
    },
    {
      id: "processing", title: "Data ng customers: sino ang gumagawa ng ano", body: [
        "Para sa data ng card ng customers, ang tindahan ang personal information controller at kami ang personal information processor nito sa ilalim ng Data Privacy Act. Sa paggamit ng serbisyo, inuutusan kami ng tindahan na i-process ang data na iyon para patakbuhin ang loyalty program nito, at pumapayag kami na:",
        { list: [
          "i-process lang ito para ibigay ang serbisyo at ayon sa utos ng tindahan, at hindi kailanman ibenta o gamitin para sa sarili naming marketing;",
          "panatilihin itong kumpidensyal, at staff lang na kailangan ito para sa support ang makakakita, na naka-log ang bawat paghanap;",
          "protektahan ito gamit ang mga hakbang sa seguridad na nasa aming Privacy notice;",
          "gamitin lang ang mga service provider na nakalista sa aming Privacy notice, na may parehong tungkulin, at sabihin sa mga tindahan bago magdagdag ng bago;",
          "tulungan ang tindahan na sagutin ang hiling ng customers at tuparin ang sarili nitong tungkulin sa batas;",
          "sabihin sa tindahan nang walang antala, at sa loob ng 72 oras, kung may malaman kaming breach na sangkot ang data ng customers nito;",
          "burahin ang data kapag umalis ang tindahan, maliban sa kailangang itago ayon sa batas.",
        ] },
      ],
    },
    {
      id: "plans", title: "Plans at bayad", body: [
        { list: [
          `May ${TRIAL_DAYS}-araw na libreng trial ng Pro plan ang mga bagong tindahan. Walang hinihinging detalye ng bayad.`,
          "Nasa Plan page ang presyo, limitasyon at features ng bawat plan, at ang mga add-on. Idinadagdag ang add-ons sa bayad na plan at kasabay nitong natatapos. Kapag hindi na kasama sa plan mo ang isang feature, mananatili ang na-set up mo pero hindi gagamitin hangga't wala ulit sa iyo ang feature.",
          "Sasabihin namin bago magbago ang presyo; sa susunod mong bayad magsisimula ang bagong presyo.",
          "Magbayad sa GCash o bank transfer at i-upload ang resibo. Mapapahaba ang plan mo kapag nasuri na namin ang bayad. Hindi nire-refund ang bayad, maliban kung hinihingi ng batas.",
          `Kapag natapos ang bayad na plan, gagana pa ito nang ${GRACE_DAYS} araw. Saka lilipat ang tindahan sa Free plan, at gagana pa rin ang mga dating card.`,
          "Kapag lampas na sa limit ng customers ng plan, hindi na makakasali ang bagong customers hangga't hindi nag-a-upgrade ang tindahan.",
          `Kung mas marami ang customers ng tindahan kaysa sa pinapayagan ng Free plan, titigil ang bagong stamps ${STAMP_GRACE_DAYS} araw matapos ang plan o trial, hanggang ma-renew ito. Walang binubura, at makukuha pa rin ng customers ang rewards na naipon na nila.`,
        ] },
      ],
    },
    {
      id: "fair", title: "Patas na paggamit", body: [
        { list: [
          "Huwag gamitin ang serbisyo sa anumang ilegal, o para mag-spam.",
          "Huwag magbigay ng stamps o rewards na hindi pinaghirapan, o gumawa ng pekeng customers.",
          "Sumulat lang ng tapat na review tungkol sa sarili mong bisita: walang insulto, spam, o personal na detalye ng ibang tao.",
          "Huwag subukang manghimasok, pabagsakin ang system, o tingnan ang data ng ibang tindahan.",
          "Huwag mag-upload ng logo o litratong wala kang karapatang gamitin, o nakakasakit.",
        ] },
      ],
    },
    {
      id: "closing", title: "Pag-pause at pagsara", body: [
        "Puwede naming i-pause ang tindahang lumalabag sa terms na ito, naglalagay sa panganib sa customers, o inireklamo ng daya, at sasabihin namin sa may-ari kung bakit. Habang naka-pause, nakikita pa rin ang mga card pero walang stamps o bagong card na maibibigay.",
        "Puwedeng isara ng owners ang account nila kahit kailan sa pagkontak sa amin. Saka namin buburahin ang data ng tindahan, kasama ang detalye ng customers, maliban sa kailangang itago ayon sa batas. I-download muna ang customer list mo kung kailangan mo.",
        "Puwedeng tanggalin ng customers ang card kahit kailan mula sa screen ng card.",
      ],
    },
    {
      id: "service", title: "Ang serbisyo", body: [
        `Sinisikap naming panatilihing gumagana at ligtas ang ${b}, pero ibinibigay ito nang ganito, at hindi namin maipapangakong hindi ito kailanman babagsak o magkakamali. Puwede naming pagandahin o baguhin ang features. Kung may tatanggalin kaming mahalaga, sasabihin namin sa mga tindahan nang maaga.`,
      ],
    },
    {
      id: "liability", title: "Ang aming pananagutan", body: [
        "Hangga't pinapayagan ng batas, hindi kami mananagot sa di-tuwirang pagkalugi, gaya ng nawalang kita o customers, o sa ipinapangako o ibinibigay ng mga tindahan bilang rewards. Ang kabuuang pananagutan namin sa isang tindahan ay hanggang sa ibinayad nito sa amin sa loob ng 12 buwan bago ang claim. Walang anuman dito na naglilimita sa karapatan mo sa batas ng Pilipinas tungkol sa consumer o data privacy.",
      ],
    },
    {
      id: "law", title: "Batas at hindi pagkakaunawaan", body: [
        `Ang batas ng Pilipinas ang sumasaklaw sa terms na ito. Subukan muna nating ayusin ang anumang problema sa pag-uusap. Kung hindi, ang mga korte ng ${facts.venue} ang magpapasya.`,
      ],
    },
    {
      id: "changes", title: "Mga pagbabago sa terms na ito", body: [
        `Ito ang bersyon ${facts.termsVersion}. Magbibigay kami sa mga tindahan ng abiso nang hindi bababa sa 15 araw bago ang mahahalagang pagbabago, sa email o sa dashboard. Ang patuloy na paggamit matapos iyon ay nangangahulugang tinatanggap mo ang mga ito.`,
      ],
    },
    {
      id: "contact", title: "Makipag-ugnayan sa amin", body: ["May tanong tungkol sa terms na ito? Kontakin kami gamit ang detalye sa ibaba."],
    },
  ],
};

export const legal: typeof en = { page, privacy, terms };
