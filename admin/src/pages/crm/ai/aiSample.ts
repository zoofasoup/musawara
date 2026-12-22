// Sample content for the AI agent screens. Nothing here is real: invented business, steps and numbers, so the screens can be reviewed
// before any of it is connected. Stage 2 replaces each export with data from the agent's own records.

export type FlowStep = { id: number; name: string; when: string; does: string; next: string };

export const TRIAGE: FlowStep = {
  id: 1,
  name: "Triage",
  when: "The first step of every chat.",
  does: "Read the message and find the intent: package or price question, payment, consultation, status check, complaint, or other. On the first message, greet and answer in the matching step in the same turn. Ask once for name, travel month, number of people and family needs, unless the customer already said them.",
  next: "Goes to the step that matches the intent.",
};

export const BRANCHES: FlowStep[] = [
  { id: 2, name: "Complaint, refund, emergency", when: "The customer complains, is angry, asks for a refund or cancel, asks for a call, or reports an emergency.", does: "Answer with empathy and never argue. For an emergency, tell the customer to contact the group leader at once and give the office number. Create a complaint ticket once, then hand over to a person.", next: "Back to Triage." },
  { id: 3, name: "Payment proof", when: "The customer sends a photo or file of a transfer receipt.", does: "Say the proof is received and that the admin will check it. Never say the payment is confirmed. If there is no image, ask for the photo.", next: "Hand over to the admin, then back to Triage." },
  { id: 4, name: "Registration status", when: "The customer asks about a registration, a document or a payment summary, or gives a registration number.", does: "Ask for the name and registration number, check them once, and tell only what the check returns.", next: "Back to Triage." },
  { id: 5, name: "Consultation", when: "The customer wants a consultation call or a reschedule.", does: "Offer up to three open slots at least three hours away, book the one chosen, and send the meeting link only after the booking succeeds.", next: "Back to Triage." },
  { id: 6, name: "Package and payment info", when: "The customer asks about a package, price, date, seats, what is included, or how to pay.", does: "Look up live packages before saying any price, date or seat count. A departure is closed only when the system says so. Recommend one open departure that fits.", next: "To the summary step once a package is chosen." },
  { id: 7, name: "Other", when: "Anything that fits none of the steps above.", does: "Answer general questions only from the knowledge base. If the answer is not there, say the team will confirm and hand over.", next: "Back to Triage." },
  { id: 8, name: "Package summary and payment proof request", when: "The customer has chosen or confirmed a package.", does: "Send a short summary: package, date, room, number of people and the total deposit. Add the payment link and ask for the transfer proof.", next: "Back to Triage." },
];

export const HAND_OVER: FlowStep = { id: 9, name: "Hand over", when: "A step asks for a person.", does: "Tell the customer that a consultant follows up, and flag the chat for the team.", next: "The last step." };

export const ALWAYS = [
  "Reply in Bahasa Indonesia. Keep replies short and friendly. Address the customer as Kak.",
];
export const NEVER = [
  "State a package, price, date or seat count unless a lookup in this turn returned it.",
  "Type a bank account number. Send the payment page link instead.",
  "Verify a transfer or say that a payment is received.",
  "Say a consultation is booked unless the booking result says it is.",
  "Say the team will follow up unless the chat is handed over in the same turn.",
  "Ask for or save an ID number, a passport number or a document photo in the chat.",
];
export const STYLE = "Warm, polite and brief. Greet with “Kak”. Refer to ourselves as “kami”. At most three sentences per message and one emoji.";

export type Tool = { id: string; name: string; what: string; on: boolean; group: "Lookups" | "Writes" | "Messaging" };
export const TOOLS: Tool[] = [
  { id: "packages", name: "Look up packages", what: "Reads live packages, prices, dates and seats from the website.", on: true, group: "Lookups" },
  { id: "status", name: "Check registration status", what: "Checks a registration by number and returns its status.", on: true, group: "Lookups" },
  { id: "slots", name: "List consultation slots", what: "Returns open consultation times for the next 14 days.", on: true, group: "Lookups" },
  { id: "lead", name: "Save a lead", what: "Creates or updates the contact with notes and a follow-up date.", on: true, group: "Writes" },
  { id: "book", name: "Book a consultation", what: "Books a slot and returns the meeting link.", on: true, group: "Writes" },
  { id: "complaint", name: "Create a complaint", what: "Opens a ticket with category and urgency.", on: true, group: "Writes" },
  { id: "tag", name: "Tag the chat", what: "Adds labels such as cold, hot or prospect from the conversation.", on: true, group: "Writes" },
  { id: "followup", name: "Schedule a follow-up", what: "Plans a check-in up to 30 days ahead.", on: true, group: "Messaging" },
  { id: "hand", name: "Hand over to a person", what: "Flags the chat for the team with a short reason.", on: true, group: "Messaging" },
  { id: "image", name: "Send a flyer", what: "Sends a stored image together with the answer.", on: false, group: "Messaging" },
];

export const KNOWLEDGE = [
  { name: "Payment and company profile", kind: "Article", updated: "21 Dec" },
  { name: "Frequently asked questions", kind: "Article", updated: "21 Dec" },
  { name: "Emergency: separated from the group or lost passport", kind: "Article", updated: "21 Dec" },
  { name: "Packages: included, conditions, cancellation, itinerary", kind: "Article", updated: "18 Dec" },
  { name: "Child, infant and senior fares", kind: "Article", updated: "23 Nov" },
  { name: "Consultation schedule", kind: "Article", updated: "6 Nov" },
  { name: "Brochure, April departures", kind: "Image", updated: "6 Nov" },
];

export const CHAT_SAMPLE: Array<{ who: "you" | "ai"; text: string }> = [
  { who: "you", text: "Change the greeting: when the customer already says the month, do not ask for it again." },
  { who: "ai", text: "Done in Triage: the month is asked only when it is missing. Nothing else changed. Review it with Compare, then request the change." },
];

export const REPORT = { total: 140, person: 75, ai: 5, waiting: 60 };
export const VERSIONS = { live: "Live · v12", draft: "1 change waiting" };

export type InboxState = "draft" | "answered" | "handed" | "off";
export type InboxChat = { id: number; name: string; last: string; time: string; state: InboxState; ai: boolean; thread: Array<{ who: "customer" | "ai"; text: string }>; draft?: string };
export const INBOX: InboxChat[] = [
  { id: 1, name: "Rina Pratama", last: "Is there a departure in April for four people?", time: "16:58", state: "draft", ai: true,
    thread: [{ who: "customer", text: "Assalamualaikum, is there a departure in April for four people?" }],
    draft: "Waalaikumussalam Kak, welcome! For April we have two open departures with enough seats for four people. May I know your name and whether anyone needs a wheelchair?" },
  { id: 2, name: "Bagas Wirawan", last: "Transfer proof sent", time: "16:46", state: "handed", ai: true,
    thread: [{ who: "customer", text: "I have transferred the deposit, sending the photo now." }, { who: "ai", text: "Thank you Kak, the proof is received and our admin will check it." }] },
  { id: 3, name: "Sari Anggraini", last: "Thank you, I will think about it first", time: "16:44", state: "answered", ai: true,
    thread: [{ who: "customer", text: "What is the price for the May departure?" }, { who: "ai", text: "The May departure is open with 12 seats left. Would you like the full price list?" }, { who: "customer", text: "Thank you, I will think about it first" }] },
  { id: 4, name: "Hendra Saputra", last: "Can we move my consultation?", time: "16:37", state: "off", ai: false,
    thread: [{ who: "customer", text: "Can we move my consultation to Friday?" }] },
  { id: 5, name: "Maya Lestari", last: "Is a wheelchair possible?", time: "16:29", state: "draft", ai: true,
    thread: [{ who: "customer", text: "My mother uses a wheelchair, is that possible?" }],
    draft: "Thank you for telling us Kak. Our consultant will explain the services for a wheelchair. May I know the travel month you prefer?" },
];

export type Switch = { id: string; name: string; what: string; on: boolean };
export const SETTINGS_GROUPS: Array<{ title: string; items: Switch[] }> = [
  { title: "Messages", items: [{ id: "first", name: "First message", what: "Send a preset message at the start of a conversation.", on: false }] },
  { title: "Handover and escalation", items: [
    { id: "reply-before", name: "Reply before escalating", what: "The AI may send a message before it hands the chat to a person.", on: true },
    { id: "skip-pending", name: "Skip pending messages on release", what: "When the chat returns to the AI, answer only messages that arrive after the release.", on: true },
    { id: "after-esc", name: "Keep replying after escalation", what: "The AI keeps answering until a person takes over.", on: false },
    { id: "unsupported", name: "Escalate unsupported messages", what: "A message with no readable content goes to a person.", on: true },
  ] },
];
export const NO_REPLY = [
  { id: "always", name: "Always reply or escalate", what: "The AI must reply, escalate or close every turn. It never ends a chat silently." },
  { id: "allow", name: "Allow no reply", what: "The AI may decide a turn needs no answer and wait for the next message." },
  { id: "never", name: "Never reply (silent analyst)", what: "The AI never writes to the customer. It only reads chats and updates records." },
];
export const DELIVERY = [
  { id: "wa-main", name: "Main WhatsApp number", kind: "WhatsApp", connected: true, on: true },
  { id: "wa-backup", name: "Backup WhatsApp number", kind: "WhatsApp", connected: false, on: false },
  { id: "web", name: "Website live chat", kind: "Web chat", connected: true, on: true },
  { id: "tt", name: "TikTok messages", kind: "TikTok", connected: true, on: false },
];
export const FOLLOW_UP: Switch[] = [
  { id: "quiet", name: "Follow up quiet chats", what: "Send one reminder when a customer has not answered for a day.", on: true },
  { id: "meet", name: "Remind before a consultation", what: "Send a reminder the day before a booked call.", on: true },
  { id: "stop", name: "Stop when a person replies", what: "Never follow up in a chat a person has taken over.", on: true },
];

export const VERSION_LIST = [
  { id: "draft", name: "Draft", when: "Today 16:05", by: "You", note: "Ask for the month only when it is missing", state: "draft" as const },
  { id: "v12", name: "v12", when: "Today 10:56", by: "You", note: "Live", state: "live" as const },
  { id: "v11", name: "v11", when: "Yesterday 18:38", by: "You", note: "Payment proof step rewritten", state: "old" as const },
  { id: "v10", name: "v10", when: "20 Dec 14:02", by: "Team", note: "Consultation step added", state: "old" as const },
];
export const DIFF_SAMPLE = {
  step: "Triage",
  before: "Greet the customer and ask which month they plan to travel.",
  after: "Greet the customer. Ask which month they plan to travel only if they have not said it yet.",
};

export const GLOBAL_SECTIONS = [
  { value: "mode" as const, label: "Mode" },
  { value: "chats" as const, label: "Chat display" },
  { value: "labels" as const, label: "Labels" },
  { value: "replies" as const, label: "Quick replies" },
  { value: "csat" as const, label: "Satisfaction" },
  { value: "webhook" as const, label: "Webhook" },
  { value: "history" as const, label: "Version history" },
];
export const GLOBAL_SWITCHES: Record<string, Switch[]> = {
  chats: [
    { id: "simple", name: "Simple chat view", what: "Show the team a plain chat list: name, last message, time and unread count.", on: false },
    { id: "allbox", name: "Show every inbox in the sidebar", what: "Turn off to show only the combined inbox.", on: true },
  ],
  labels: [
    { id: "follow", name: "Labels follow the customer", what: "A label added in one chat is added to the same customer's other chats.", on: true },
    { id: "appt", name: "Link labels with consultations", what: "A chat's labels stay in step with its booked consultation.", on: true },
    { id: "hide", name: "Hide labels in the chat list", what: "Labels stay in the chat details, filters and reports.", on: false },
  ],
  replies: [
    { id: "tpl", name: "Turn approved templates into quick replies", what: "Create a team quick reply for every template when it is created or synced.", on: false },
  ],
  csat: [
    { id: "per-agent", name: "Satisfaction score per person", what: "Show who handled the chat when the score arrived.", on: true },
    { id: "survey", name: "Send a satisfaction survey", what: "Ask for a score after a chat closes.", on: false },
  ],
};
export const MODES = [
  { id: "off", name: "Off", what: "The AI answers nothing." },
  { id: "testing", name: "Testing", what: "The AI answers only the test number." },
  { id: "live", name: "Live", what: "The AI answers chats automatically." },
];

export const REPORT_MORE = {
  spend: { total: "Rp 18,4 jt", leads: 312, perLead: "Rp 59 rb" },
  pipeline: [
    { stage: "New", n: 7 },
    { stage: "Qualifying", n: 412 },
    { stage: "Hot", n: 96 },
    { stage: "Checkout", n: 20 },
    { stage: "Won", n: 4 },
  ],
};

export type AssistantMsg = { who: "you" | "ai"; text: string; draft?: boolean };
export const ASSISTANT_CHATS: Array<{ id: string; title: string; when: string; thread: AssistantMsg[] }> = [
  { id: "c1", title: "Greeting: do not ask the month twice", when: "Today", thread: [
    { who: "you", text: "Change the greeting: when the customer already says the month, do not ask for it again." },
    { who: "ai", text: "Done in Triage: the month is asked only when it is missing. Nothing else changed. Review it with Compare, then request the change.", draft: true },
  ] },
  { id: "c2", title: "Answer faster about wheelchairs", when: "Yesterday", thread: [
    { who: "you", text: "When someone mentions a wheelchair, hand the chat to a person right away." },
    { who: "ai", text: "Done in Triage: a mention of a wheelchair or special needs now hands the chat over. It is live as v11." },
  ] },
  { id: "c3", title: "Payment proof reply", when: "20 Dec", thread: [
    { who: "you", text: "The reply to a payment proof should thank the customer and say a person will check it." },
    { who: "ai", text: "Done in Payment proof. It never says the payment is verified. It is live as v10." },
  ] },
];
export const ASSISTANT_REPLY = "This is a sample screen. When it is connected, I will prepare a draft change for you to review and compare before it goes live.";
export const ASSISTANT_STARTERS = ["Make the greeting shorter", "Never mention prices in the first reply", "Hand over when the customer is angry"];
