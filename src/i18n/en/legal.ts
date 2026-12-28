import type { IconName } from "@/components/ui/icon";
import { brand, legal as facts } from "@/config/brand";
import { GRACE_DAYS, STAMP_GRACE_DAYS, TRIAL_DAYS } from "@/config/plan-rules";

/** A paragraph, a bulleted list, or a small table. Kept as data so both languages render the same way. */
export type Block = string | { list: string[] } | { table: { head: string[]; rows: string[][] } };
export type Section = { id: string; title: string; body: Block[] };
export type LegalDoc = { title: string; intro: string; summary: [icon: IconName, text: string][]; sections: Section[] };

const b = brand.name;
const years = facts.retentionYears;

/** Words around both documents. */
const page = {
  updated: (date: string, version: string) => `Last updated ${date} · Version ${version}`,
  draft: "Draft. This text still needs a legal review and the company's details before the public launch.",
  summaryTitle: "In plain words",
  contents: "On this page",
  details: "The full details",
  forShop: (shop: string) => `You're joining ${shop}. ${shop} runs this loyalty card and is responsible for your card details. ${b} runs the system for them.`,
  contact: { title: "Contact us", company: "Company", address: "Address", email: "Email", dpo: "Data Protection Officer", regulator: "National Privacy Commission" },
  links: { label: "About this service", privacy: "Privacy", terms: "Terms", help: "Help" },
};

const privacy: LegalDoc = {
  title: "Privacy notice",
  intro: `How ${b} and the shops that use it collect, use and protect your personal data.`,
  summary: [
    ["shop", "Your card belongs to the shop you joined. Only that shop sees your name and number. Other shops can't."],
    ["card", "We keep only what the card needs: your name, mobile number, and your visits and rewards at that shop."],
    ["text", "Offer texts are optional. Turn them on or off on your card any time."],
    ["lock", "We never sell your data. No ads and no tracking cookies."],
    ["star", "Reviews are optional. Once the shop approves one, anyone can read it, shown with your first name and last initial."],
    ["x", `You can remove your card yourself. Cards with no visit for ${years} years are erased automatically.`],
    ["admin", "You have rights under the Data Privacy Act of 2012. Ask the shop or us, or go to the National Privacy Commission."],
  ],
  sections: [
    {
      id: "who", title: "Who we are and who is responsible", body: [
        `${b} is a digital loyalty card service run by ${facts.company}, ${facts.address} ("we", "us").`,
        "There are two kinds of data, with two kinds of responsibility:",
        { list: [
          "Customer card details: the shop you join is the personal information controller. It decides why and how your card details are used. We are its personal information processor: we store and handle them only to run the shop's card, on its instructions and under our Terms.",
          "Shop owner accounts, payments and this website: we are the personal information controller.",
        ] },
        "This notice follows the Data Privacy Act of 2012 (Republic Act No. 10173), its Implementing Rules and Regulations, and the rules of the National Privacy Commission.",
      ],
    },
    {
      id: "collect", title: "What we collect", body: [
        { table: { head: ["From", "What", "How we get it"], rows: [
          ["Customers", "Name and mobile number. Your visits, stamps, points and rewards claimed, any amount or quantity the staff enter, the date, time and branch, and which staff member served you. Whether you agreed to offer texts, and to which version of this notice. If you write a review: your stars, your words and the name it's shown with.", "From you when you join or write a review, and from the shop's staff at each visit"],
          ["Shop owners", "Email address and password (stored scrambled by our sign-in provider). Shop name, type, logo, photo and reward settings. For payments: the method, reference number, amount and a screenshot of the receipt.", "From the owner"],
          ["Counter staff", "Name, role, a 4-digit PIN (stored scrambled), the counter phones they use, and what they do at the counter.", "From the shop owner"],
          ["Everyone", "Cookies (see Cookies below). Your internet (IP) address, used to stop abuse and kept in our hosting provider's short-term logs. Your browser type.", "From your browser"],
        ] } },
        "We don't ask for your birthday, home address, ID or location, and we don't read your contacts. The camera is used only to scan QR codes on your own phone. No picture is saved.",
      ],
    },
    {
      id: "why", title: "Why we use it, and our lawful basis", body: [
        { table: { head: ["What we do", "Lawful basis"], rows: [
          ["Run your loyalty card: show your stamps and rewards, and let staff find your card", "Your consent when you join, and to provide the card you signed up for"],
          ["Move your card to a new phone after the staff check who you are", "To provide the card, and our legitimate interest in stopping anyone else from taking it"],
          ["Let the shop text you about offers", "Your separate, optional consent"],
          ["Show your review on the shop's public pages", "Your consent, when you post it"],
          ["Prevent fraud and abuse: PIN lock-outs, limits on tries, activity logs, undoing mistakes with a reason", "Legitimate interest in keeping cards and stamps honest"],
          ["Show the shop simple totals, such as visits and customers who came back", "To provide the card program for the shop"],
          ["Run owner accounts, plans and payments", "Our contract with the shop owner"],
          ["Keep payment records and answer lawful requests from authorities", "Legal obligation"],
        ] } },
        "We don't use your data for automated decisions about you, for profiling or advertising, or to train AI.",
      ],
    },
    {
      id: "offers", title: "Offer texts", body: [
        "Offer texts are optional. They're off unless you tick the box when you join.",
        "If you agree, the shop may text you about offers, for example when you haven't visited for a while. The shop sends these from its own phone. We don't send texts, and we never share your number with advertisers.",
        "To stop them, open your card and turn off Offer texts, or tell the shop. Your stamps aren't affected.",
      ],
    },
    {
      id: "reviews", title: "Reviews", body: [
        "Writing a review is optional, and you can only do it after a real visit.",
        "Once the shop approves it, anyone can see your stars, your words, the month, and your first name with the first letter of your last name, for example Ana R. Your number is never shown. The shop may choose not to show a review.",
        "You can edit or delete your review on your card at any time. It's also deleted when your card is removed. Please don't put phone numbers or other personal details in a review.",
      ],
    },
    {
      id: "share", title: "Who can see your data", body: [
        { list: [
          "The shop you joined and its owner: your name, full number, visits and rewards, to run the card.",
          "The shop's counter staff: your name and only the last 4 digits of your number.",
          `${b} support staff: only when needed to help the shop or you, one customer at a time. Each look-up needs a reason and is saved in a log.`,
          "Our service providers (see Where your data is stored), who run the system for us under contracts that require them to protect it.",
          "Government authorities or courts, only when the law requires it.",
          "Anyone: a review you write, once the shop approves it.",
        ] },
        `Other shops on ${b} can't see your details, even if you have cards at several shops. We never sell or rent personal data.`,
      ],
    },
    {
      id: "where", title: "Where your data is stored", body: [
        "Your data is kept by these providers, in Singapore:",
        { table: { head: ["Provider", "What it does", "Location"], rows: facts.hosting.map((h) => [h.name, h.role.en, h.where]) } },
        "The Data Privacy Act allows data to be kept outside the Philippines when it stays protected. We remain responsible for it, choose providers with strong security, and bind them by contract to protect it.",
      ],
    },
    {
      id: "keep", title: "How long we keep it", body: [
        { table: { head: ["Data", "How long"], rows: [
          ["Your card (name and number)", `Until you or the shop removes it, or ${years} years after your last visit or reward, whichever comes first. Then your name and number are erased.`],
          ["Visits on a removed card", "Kept without your name or number, so the shop's totals stay correct. It can no longer be linked to you."],
          ["Your offer-text and privacy choices", "As long as the card exists, as proof of what you agreed to."],
          ["Your review", "Until you delete it, or your card is removed."],
          ["Your card sign-in on this phone (cookie)", `Up to ${facts.walletCookieDays} days, about 13 months.`],
          ["Owner accounts, shop settings and activity logs", "While the shop's account is open. When it closes, we delete them, except records the law requires us to keep."],
          ["Payment records and receipt screenshots", "As long as tax and accounting laws require."],
          ["Internet addresses used to stop abuse", "Stored scrambled, for 1 day."],
        ] } },
      ],
    },
    {
      id: "protect", title: "How we protect it", body: [
        { list: [
          "Every connection between your phone and us is encrypted (HTTPS).",
          "Each shop's data is walled off by the database itself, not only by the app, so one shop can never read another's.",
          "PINs, card sign-ins and recovery codes are stored scrambled (hashed), never as plain text.",
          "Counter phones must be connected by the owner, and a PIN locks after 5 wrong tries.",
          "Admin accounts need a second sign-in step with an authenticator app.",
          "Moving a card, undoing a stamp, removing a customer, downloading the customer list and every admin look-up are logged.",
          "Payment receipts can be opened only by our admins.",
        ] },
        "No system is perfectly secure. If something goes wrong, see Data breaches below.",
      ],
    },
    {
      id: "cookies", title: "Cookies", body: [
        "We use only the cookies the app needs to work. There are no advertising, analytics or tracking cookies, and no third-party trackers, so there's nothing to switch off.",
        { table: { head: ["Cookie", "What it does", "How long"], rows: [
          ["konek_wallet", "Keeps your cards on this phone, without a password", `${facts.walletCookieDays} days`],
          ["konek_device", "Marks a counter phone the shop owner connected", "400 days"],
          ["konek_staff", "Keeps a staff member signed in at the counter", "12 hours"],
          ["konek_owner, sb-…", "Keep a shop owner signed in (sb- cookies are set by our sign-in provider, Supabase)", "12 hours"],
          ["konek_admin", `Keeps a ${b} admin signed in`, "8 hours"],
          ["lang", "Remembers English or Filipino", "1 year"],
        ] } },
        "Clearing your browser's cookies removes your cards from this phone. Your stamps are safe: ask the shop's staff to move your card back.",
      ],
    },
    {
      id: "rights", title: "Your rights and how to use them", body: [
        { table: { head: ["Your right", "How to use it"], rows: [
          ["To be informed", "This notice. Ask us or the shop if anything is unclear."],
          ["To access your data", "Your card shows your name, number and visits under Your details. Ask the shop or us for a full copy."],
          ["To correct it", "Ask the shop's staff or owner."],
          ["To object, or withdraw consent", "Turn off Offer texts on your card. To stop using the card completely, remove it."],
          ["To erasure or blocking", "Tap Remove this card on your card, or ask the shop or us."],
          ["To data portability", "Ask the shop for a copy in a common format. Owners can download their customer list as a spreadsheet."],
          ["To damages", "If you're harmed by wrong or unlawful use of your data, you may claim damages."],
          ["To file a complaint", "With the National Privacy Commission (privacy.gov.ph). Please tell us too, so we can fix it."],
        ] } },
        "The shop is responsible for your card, so we may pass your request to it and help it answer. We may ask you to show who you are first, so no one else can see or erase your card. We reply within 30 days.",
        "The lawful heirs of a customer who has died may use these rights for them.",
      ],
    },
    {
      id: "children", title: "Children", body: [
        "Customers under 18 should ask a parent or guardian before joining. A parent or guardian who wants a child's card removed can ask the shop or contact us.",
      ],
    },
    {
      id: "breach", title: "Data breaches", body: [
        "If a breach puts your data at real risk of harm, we and the shop will tell the National Privacy Commission and the people affected within 72 hours of finding out, as the law requires, and explain what we're doing about it.",
      ],
    },
    {
      id: "changes", title: "Changes to this notice", body: [
        `This is version ${facts.noticeVersion}. When we change it, we update the date at the top. If a change affects how your data is used in a big way, we'll tell you on your card and ask for your consent again where the law requires.`,
      ],
    },
    {
      id: "contact", title: "Contact us", body: [
        "For any privacy question or request, contact our Data Protection Officer using the details below. You can also contact the National Privacy Commission at privacy.gov.ph.",
      ],
    },
  ],
};

const terms: LegalDoc = {
  title: "Terms of Service",
  intro: `The rules for using ${b}, for customers and for shops.`,
  summary: [
    ["card", "The card is free for customers. Shops pay for a plan."],
    ["gift", "Rewards are set and given by each shop, not by us."],
    ["lock", "Shops' customer lists are theirs. We only run them, and never sell them."],
    ["plan", `Plans are paid by GCash or bank transfer. When a plan ends you get ${GRACE_DAYS} more days, then the Free plan.`],
    ["warn", "Play fair: no fake stamps, spam or attempts to break in."],
    ["x", "You can leave any time. Customers can remove a card themselves."],
  ],
  sections: [
    {
      id: "about", title: "About these terms", body: [
        `These terms are an agreement between you and ${facts.company} for using ${b}. By using it, you agree to them. If you don't agree, please don't use the service.`,
        "Our Privacy notice explains how personal data is handled, and is part of these terms.",
      ],
    },
    {
      id: "who", title: "Who can use it", body: [
        { list: [
          "Customers: the card is free. You need a Philippine mobile number. If you're under 18, ask a parent or guardian first.",
          "Shop owners: you must be 18 or older and allowed to agree for your business. During the pilot, you also need an invite code.",
          "Keep your password, PINs and counter phones safe. You're responsible for what's done with them.",
        ] },
      ],
    },
    {
      id: "rewards", title: "Rewards are the shop's promise", body: [
        `Each shop sets its own stamps, points, levels and rewards, and gives the rewards itself. ${b} provides the card system, not the rewards.`,
        "A shop may change its program. Stamps and points already earned stay, unless they expire under the shop's rules. Rewards have no cash value and can't be sold or moved to another person or shop, unless the shop allows it.",
        `If a shop closes or stops using ${b}, its rewards end. Questions about a reward go to the shop.`,
      ],
    },
    {
      id: "shops", title: "What shops agree to", body: [
        { list: [
          "Give rewards honestly, as shown on the card.",
          "Use customer data only to run your loyalty program, and keep it confidential.",
          "Text only customers who agreed to offers, and stop when they ask.",
          "Help customers who ask to see, correct or delete their data. Use Remove customer for deletions.",
          "Approve or hide reviews fairly, and never give rewards in exchange for good reviews.",
          "Tell us straight away if you think customer data was lost, leaked or misused.",
          "Make sure each staff member uses their own PIN and follows these terms.",
        ] },
      ],
    },
    {
      id: "processing", title: "Customer data: who does what", body: [
        "For customer card data, the shop is the personal information controller and we are its personal information processor under the Data Privacy Act. By using the service, the shop instructs us to process that data to run its loyalty program, and we agree to:",
        { list: [
          "process it only to provide the service and on the shop's instructions, and never sell it or use it for our own marketing;",
          "keep it confidential, and let only staff who need it for support see it, with every look-up logged;",
          "protect it with the security measures described in our Privacy notice;",
          "use only the service providers listed in our Privacy notice, bound by the same duties, and tell shops before adding new ones;",
          "help the shop answer customers' requests and meet its own duties under the law;",
          "tell the shop without delay, and within 72 hours, if we learn of a breach involving its customers' data;",
          "delete the data when the shop leaves, except what the law requires us to keep.",
        ] },
      ],
    },
    {
      id: "plans", title: "Plans and payment", body: [
        { list: [
          `New shops get a ${TRIAL_DAYS}-day free trial of the Pro plan. No payment details needed.`,
          "The Plan page shows each plan's price, limits and features, and any add-ons. Add-ons go on top of a paid plan and end with it. If your plan stops including a feature, what you set up is kept but not used until you have the feature again.",
          "We'll tell you before a price changes; the new price applies from your next payment.",
          "Pay by GCash or bank transfer and upload the receipt. Your plan is extended once we check the payment. Payments aren't refundable, except where the law requires.",
          `When a paid plan ends, it keeps working for ${GRACE_DAYS} more days. Then the shop moves to the Free plan, and existing cards keep working.`,
          "Over the plan's customer limit, new customers can't join until the shop upgrades.",
          `If the shop has more customers than the Free plan allows, new stamps pause ${STAMP_GRACE_DAYS} days after the plan or trial ends, until it's renewed. Nothing is deleted, and customers can still claim rewards they already earned.`,
        ] },
      ],
    },
    {
      id: "fair", title: "Fair use", body: [
        { list: [
          "Don't use the service for anything illegal, or to send spam.",
          "Don't give stamps or rewards that weren't earned, or create fake customers.",
          "Write honest reviews of your own visits only: no insults, spam, or other people's personal details.",
          "Don't try to break in, overload the system, or see other shops' data.",
          "Don't upload logos or photos you have no right to use, or that are offensive.",
        ] },
      ],
    },
    {
      id: "closing", title: "Pausing and closing", body: [
        "We may pause a shop that breaks these terms, puts customers at risk, or is reported for fraud, and we'll tell the owner why. While a shop is paused, cards stay visible, but no stamps or new cards can be given.",
        "Owners can close their account at any time by contacting us. We then delete the shop's data, including customer details, except what the law requires us to keep. Download your customer list first if you need it.",
        "Customers can remove a card at any time from the card screen.",
      ],
    },
    {
      id: "service", title: "The service", body: [
        `We work to keep ${b} running and safe, but it's provided as it is, and we can't promise it will never be down or free of errors. We may improve or change features. If we remove something important, we'll tell shops in advance.`,
      ],
    },
    {
      id: "liability", title: "Our responsibility", body: [
        "As far as the law allows, we're not liable for indirect losses, such as lost profits or lost customers, or for what shops promise or give as rewards. Our total liability to a shop is limited to what it paid us in the 12 months before the claim. Nothing here limits your rights under Philippine consumer or data privacy law.",
      ],
    },
    {
      id: "law", title: "Law and disputes", body: [
        `These terms are governed by the laws of the Philippines. Let's first try to settle any problem by talking. If we can't, the courts of ${facts.venue} will decide.`,
      ],
    },
    {
      id: "changes", title: "Changes to these terms", body: [
        `This is version ${facts.termsVersion}. We'll give shops at least 15 days' notice of important changes, by email or in the dashboard. Using the service after that means you accept them.`,
      ],
    },
    {
      id: "contact", title: "Contact us", body: ["Questions about these terms? Contact us using the details below."],
    },
  ],
};

export const legal = { page, privacy, terms };
