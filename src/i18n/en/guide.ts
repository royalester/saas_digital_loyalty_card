/** The home page, the Help page and the step-by-step tours. */
export const home = {
  title: "Pick what fits you",
  customer: { title: "I have a loyalty card", text: "See your stamps, points and rewards." },
  staff: { title: "I work at a shop counter", text: "Give stamps and rewards to customers." },
  owner: { title: "I own a shop", text: "Set up your card, rewards and team." },
  sample: "Try the sample shops (this computer only)",
  howTitle: "How it works",
  how: ["Scan the QR code at the shop's counter.", "Type your name and mobile number. Your card opens.", "Show your card's QR code every visit to collect stamps."],
};

type QA = [question: string, answer: string];
export const help = {
  title: "Help",
  text: "Short answers to common questions. Tap a question to open it.",
  tour: "Show me around",
  roles: { customer: "Customers", staff: "Counter staff", owner: "Shop owners", admin: "Konek+ admin" },
  customer: [
    ["How do I get a card?", "Scan the QR code on the shop's counter poster with your phone camera. Type your name and number, and your card opens straight away. No app to install."],
    ["How do I collect stamps?", "Open your card and show its QR code to the staff. They scan it and the stamp appears on your card by itself."],
    ["Where are my cards?", "Open this site and tap \"I have a loyalty card\", or add it to your home screen from your browser's menu so it's one tap away."],
    ["How do I claim a reward?", "When a reward is ready it shows a green Ready mark. Tell the staff you'd like it; they give it from their counter phone."],
    ["I changed or lost my phone", "Your stamps are safe. Visit the shop and ask the staff to move your card. They show a QR code that you scan with your new phone."],
    ["Who can see my number?", "Only the shop you joined. Staff see only the last 4 digits. Tap Privacy at the bottom of any page to read how your data is used."],
    ["How do I stop offer texts?", "Open your card and scroll to Your details and privacy. Tap Turn off next to Offer texts. Your stamps aren't affected."],
    ["How do I review a shop?", "After your first visit, open your card and find Rate your visit. Pick the stars, add a few words if you like, and post. The shop approves it before it's shown, with your first name and last initial."],
    ["How do I delete my card?", "Open the card and tap Remove this card at the bottom. Your name and number are erased from that shop. Your stamps there are lost, so claim any ready reward first."],
  ] satisfies QA[],
  staff: [
    ["How do I give a stamp?", "Tap Scan customer's QR and point the camera at the customer's card. Then tap the big Add stamp button."],
    ["The customer can't show their QR code", "Use the search box: type their name or the last 4 digits of their number, then tap their name."],
    ["How do I give a reward?", "Open the customer. A yellow banner shows each reward that's ready. Tap Give, then confirm."],
    ["I made a mistake", "Managers can undo the last few entries under Fix a mistake on the customer's screen. Pick the reason and confirm."],
    ["Someone else is using the counter", "Tap Switch person at the top and pick your name, then enter your own PIN."],
    ["A customer hasn't joined yet", "Tap Show join QR. The customer scans it with their phone camera to get a card."],
  ] satisfies QA[],
  owner: [
    ["How do customers join?", "Print your counter poster from Home and put it where customers pay. They scan its QR code to get a card."],
    ["How do I connect a counter phone?", "Go to Team, add each person with a 4-digit PIN, then tap Connect a phone and scan the code with the counter phone."],
    ["How do I change what customers earn?", "Go to Rewards. Choose how they earn and add the rewards they can claim. New visits use the new settings."],
    ["How do I find a customer?", "Use Find a customer at the top of any page. Type a name or a few digits of their number."],
    ["How do I invite back quiet customers?", "On Customers, tap Away 30+ days. Customers who agreed to offers have a Text button that opens a ready message."],
    ["How do I pay for a plan?", "Open Plan, send the amount by GCash or bank transfer, then fill in the form with the reference number and a screenshot."],
    ["Why does a page say Not in your plan?", "That feature comes with a higher plan or as an add-on. The page shows the price. Anything you already set up is saved and comes back when you upgrade."],
    ["How do reviews work?", "Customers can review your shop after a visit. New reviews wait under Reviews until you tap Show it. Shown reviews appear on your join page and your public reviews page, which you can share."],
    ["A customer asked to be deleted", "Find the customer, open them, and tap Remove customer under Privacy. Their name and number are erased; their visits stay in your totals without a name."],
    ["What must I do about privacy?", "Use customer details only for your loyalty card. Text only customers who agreed to offers, and stop when asked. Help customers who ask to see, fix or delete their details. The Terms page explains the rest."],
  ] satisfies QA[],
  admin: [
    ["What should I do first each day?", "Open Overview. Needs your attention lists payments to check and shops that need a nudge, each with one button."],
    ["How do I approve a payment?", "Open Payments, compare the receipt with your GCash or bank app, then tap Approve. The shop's plan updates at once."],
    ["How do I change prices or what plans include?", "Open Settings. Features turns each feature on or off and sets its add-on price. Plans sets prices, limits and what's included. You see how many shops a change affects before you save."],
    ["How do I give one shop a feature?", "Open the shop, then Features. Choose Always on or Always off, with a reason and a last day if you want one."],
    ["Can I see a shop's customers?", "Only counts, and one customer at a time with their exact number and a reason. Every lookup is saved in the admin log."],
    ["How do I pause a shop?", "Open the shop, tap Pause and give a reason. Staff can't add stamps until you resume it. Customers keep their cards."],
  ] satisfies QA[],
};

type Step = { title: string; text: string };
export const tour = {
  customer: [
    { title: "This is your card", text: "Your stamps or points show here. It updates by itself while it's open." },
    { title: "Show this QR code", text: "Every visit, show this to the staff. They scan it to add your stamps." },
    { title: "Your rewards", text: "See what you can get and how many more you need. Ready rewards turn green." },
    { title: "Your visits", text: "Every stamp and reward is listed here, newest first." },
    { title: "All your cards", text: "Tap here to see cards from other shops." },
    { title: "Need help?", text: "Tap Help any time to see this guide again." },
  ] satisfies Step[],
  staff: [
    { title: "Scan the customer's card", text: "Tap here and point the camera at the QR code on the customer's phone." },
    { title: "Or search", text: "No QR code? Type the customer's name or the last 4 digits of their number." },
    { title: "Today at the counter", text: "Your stamps today and the last customers you served. Tap one to open them again." },
    { title: "New customer?", text: "Show the join QR code. They scan it with their camera to get a card." },
    { title: "Switch person", text: "Changing shifts? Tap here so everyone uses their own PIN." },
    { title: "Need help?", text: "Tap Help any time to see this guide again." },
  ] satisfies Step[],
  owner: [
    { title: "Your shop at a glance", text: "Visits today, this month, rewards given and customers with a card." },
    { title: "Quick actions", text: "The things owners do most: print the poster, add staff, connect a phone." },
    { title: "Find a customer", text: "Type a name or number on any page to open that customer." },
    { title: "Customers", text: "Everyone with a card. Filter who's been away and invite them back." },
    { title: "Rewards", text: "Choose how customers earn and what they can claim." },
    { title: "Card design", text: "Pick a design, colour, logo and photo for your card." },
    { title: "Team", text: "Add your staff with PINs and connect the counter phone." },
    { title: "Plan", text: "See your plan and pay by GCash or bank transfer." },
    { title: "Need help?", text: "Tap Help any time to see this guide again." },
  ] satisfies Step[],
  admin: [
    { title: "Needs your attention", text: "Payments to check and shops that need a nudge. Each has one button." },
    { title: "Search", text: "Find a shop by name, address or owner email." },
    { title: "Shops", text: "Every shop, with its plan, customers and last visit." },
    { title: "Payments", text: "Check receipts and approve or reject payments." },
    { title: "Admin log", text: "Every admin action, with its reason." },
    { title: "Settings", text: "The GCash and bank details owners pay to." },
    { title: "Need help?", text: "Tap Help any time to see this guide again." },
  ] satisfies Step[],
};
