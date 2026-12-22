// What an AI agent does, as data: steps, rules and tools. Every industry gets the same near-blank start; a template is only a head start
// that is copied into the agent and then edited by hand. Nothing here names one business. Tools are generic (items, availability,
// bookings), and a business maps them to its own system. Used by the Worker (validation) and the CRM screens (display and editing).

export type FlowStep = { id: string; name: string; when: string; does: string; next: string };
export type Flow = { template: string | null; steps: FlowStep[]; always: string[]; never: string[]; style: string; tools: Record<string, boolean> };

export type ToolDef = { id: string; name: string; what: string; group: "Lookups" | "Writes" | "Messaging" };
export const TOOL_CATALOG: ToolDef[] = [
  { id: "items", name: "Look up products or services", what: "Reads the live list, prices and details from the business's own system.", group: "Lookups" },
  { id: "availability", name: "Check availability", what: "Returns what is open: stock, seats, dates or time slots.", group: "Lookups" },
  { id: "status", name: "Check an order or booking", what: "Finds an order or booking by its number and returns its status.", group: "Lookups" },
  { id: "lead", name: "Save a lead", what: "Creates or updates the contact with notes and a follow-up date.", group: "Writes" },
  { id: "booking", name: "Create a booking", what: "Books a slot or order and returns the confirmation.", group: "Writes" },
  { id: "ticket", name: "Open a ticket", what: "Records a problem with a category and urgency.", group: "Writes" },
  { id: "tag", name: "Tag the chat", what: "Adds labels such as cold, hot or prospect from the conversation.", group: "Writes" },
  { id: "followup", name: "Schedule a follow-up", what: "Plans a check-in up to 30 days ahead.", group: "Messaging" },
  { id: "handover", name: "Hand over to a person", what: "Flags the chat for the team with a short reason.", group: "Messaging" },
  { id: "media", name: "Send a stored image or file", what: "Sends a flyer, brochure or price list together with the answer.", group: "Messaging" },
];
const TOOL_IDS = new Set(TOOL_CATALOG.map((x) => x.id));

export const LIMITS = { steps: 30, name: 60, when: 400, does: 2000, next: 300, rules: 30, rule: 300, style: 400 };

const step = (id: string, name: string, when: string, does: string, next = "Back to the first step."): FlowStep => ({ id, name, when, does, next });
const first = (does: string): FlowStep => step("s1", "Start", "The first step of every chat.", does, "Goes to the step that fits.");
const toolsOn = (...ids: string[]) => Object.fromEntries(ids.map((i) => [i, true]));

export type Template = { id: string; name: string; about: string; flow: Omit<Flow, "template"> };

export const TEMPLATES: Template[] = [
  {
    id: "blank", name: "Blank", about: "One empty step. Build the flow yourself.",
    flow: { steps: [first("")], always: [], never: [], style: "", tools: {} },
  },
  {
    id: "sales", name: "Sales and inquiries", about: "Answer questions about what you sell, then take the customer to a booking or order.",
    flow: {
      steps: [
        first("Read the message and find what the customer wants: information, a price, an order, a status check, a problem, or something else. Greet on the first message and answer in the matching step in the same turn."),
        step("s2", "Product or service info", "The customer asks what is offered, the price, what is included or how it works.", "Look up the live details before saying any price or availability. Recommend one option that fits what the customer said."),
        step("s3", "Order or booking", "The customer has chosen and wants to order or book.", "Confirm the choice, the date or quantity and the total. Create the booking only when the customer agrees, and share the confirmation only after it succeeds."),
        step("s4", "Order or booking status", "The customer asks where their order or booking is.", "Ask for the order or booking number, check it once, and tell only what the check returns."),
        step("s5", "Problem or complaint", "The customer complains, is upset, asks for a refund or reports an urgent problem.", "Answer with empathy and never argue. Open a ticket once, then hand over to a person.", "Hand over to a person."),
        step("s6", "Other", "Anything that fits none of the steps above.", "Answer general questions only from the knowledge base. If the answer is not there, say the team will confirm and hand over."),
      ],
      always: ["Keep replies short and friendly."],
      never: ["State a price, date or availability unless a lookup in this turn returned it.", "Say an order or booking is confirmed unless the booking result says so.", "Ask for passwords, card numbers or ID numbers in the chat."],
      style: "Warm, polite and brief. At most three sentences per message.",
      tools: toolsOn("items", "availability", "status", "lead", "booking", "ticket", "tag", "handover"),
    },
  },
  {
    id: "appointments", name: "Appointments and services", about: "For clinics, salons, studios and any business that sells time slots.",
    flow: {
      steps: [
        first("Find out whether the customer wants information, an appointment, to change an appointment, or has a problem."),
        step("s2", "Service info", "The customer asks about a service, price or how long it takes.", "Look up the service before saying a price or duration."),
        step("s3", "Book a slot", "The customer wants an appointment.", "Offer up to three open slots, book the one chosen, and confirm only after the booking succeeds."),
        step("s4", "Change or cancel", "The customer wants to move or cancel an appointment.", "Find the booking by name or number, then change it or hand over if it cannot be done in the chat."),
        step("s5", "Other", "Anything that fits none of the steps above.", "Answer only from the knowledge base. If the answer is not there, hand over."),
      ],
      always: ["Keep replies short and friendly."],
      never: ["Say an appointment is booked unless the booking result says so.", "Give medical, legal or financial advice."],
      style: "Calm, polite and brief.",
      tools: toolsOn("items", "availability", "status", "booking", "lead", "handover"),
    },
  },
  {
    id: "shop", name: "Online shop", about: "Product questions, stock, orders and delivery status.",
    flow: {
      steps: [
        first("Find out whether the customer asks about a product, wants to order, asks about an order, or has a problem."),
        step("s2", "Product question", "The customer asks about a product, size, colour, price or stock.", "Look up the product and its stock before answering."),
        step("s3", "Place an order", "The customer wants to buy.", "Confirm product, quantity and total, create the order, and send the payment details only after it succeeds."),
        step("s4", "Order status", "The customer asks where their order is.", "Ask for the order number, check it once, and tell only what the check returns."),
        step("s5", "Return or complaint", "The customer wants a return, refund or reports a damaged item.", "Answer with empathy, open a ticket once, then hand over to a person.", "Hand over to a person."),
      ],
      always: ["Keep replies short and friendly."],
      never: ["State a price or stock level unless a lookup in this turn returned it.", "Say a payment is received."],
      style: "Friendly and brief. At most three sentences per message.",
      tools: toolsOn("items", "availability", "status", "booking", "ticket", "lead", "handover", "media"),
    },
  },
  {
    id: "travel", name: "Travel and tours", about: "Trips, departures, seats and traveller registrations.",
    flow: {
      steps: [
        first("Find out whether the customer asks about a trip, wants to register, asks about a registration, or has a problem. Ask once for name, month and number of people, unless already said."),
        step("s2", "Trip and price info", "The customer asks about a trip, price, date, seats or what is included.", "Look up live departures before saying any price, date or seat count. Recommend one open departure that fits."),
        step("s3", "Register", "The customer has chosen a departure and wants to join.", "Send a short summary with the departure, number of people and deposit, and ask for payment proof."),
        step("s4", "Registration status", "The customer asks about a registration or gives a registration number.", "Ask for the name and number, check once, and tell only what the check returns."),
        step("s5", "Problem or emergency", "The customer complains, asks to cancel or reports an emergency.", "Answer with empathy. For an emergency, give the contact of the group leader or the office at once. Open a ticket, then hand over.", "Hand over to a person."),
      ],
      always: ["Keep replies short and friendly."],
      never: ["State a price, date or seat count unless a lookup in this turn returned it.", "Say a payment is received or verified.", "Ask for or save an ID or passport number in the chat."],
      style: "Warm, polite and brief. At most three sentences per message.",
      tools: toolsOn("items", "availability", "status", "lead", "booking", "ticket", "tag", "followup", "handover"),
    },
  },
  {
    id: "education", name: "Courses and education", about: "Course information, enrolment and student questions.",
    flow: {
      steps: [
        first("Find out whether the person asks about a course, wants to enrol, or has a question about an existing enrolment."),
        step("s2", "Course info", "The person asks about a course, schedule, fee or requirements.", "Look up the course before saying a fee or start date."),
        step("s3", "Enrol", "The person wants to join a course.", "Confirm course, class and fee, create the enrolment only when they agree, and confirm only after it succeeds."),
        step("s4", "Student question", "An enrolled student asks about their class, schedule or payment.", "Ask for the name or student number, check once, and tell only what the check returns."),
      ],
      always: ["Keep replies short and friendly."],
      never: ["State a fee, date or seat count unless a lookup in this turn returned it."],
      style: "Friendly and clear. At most three sentences per message.",
      tools: toolsOn("items", "availability", "status", "booking", "lead", "followup", "handover"),
    },
  },
];

export const templateOf = (id: string) => TEMPLATES.find((x) => x.id === id);

/** What an agent has before anyone edits it: one empty step, no rules. */
export const blankFlow = (): Flow => ({ template: "blank", ...structuredClone(TEMPLATES[0].flow) });
export const fromTemplate = (id: string): Flow | null => {
  const t = templateOf(id);
  return t ? { template: t.id, ...structuredClone(t.flow) } : null;
};

/** Reads a stored document; anything missing or damaged falls back to the blank start. */
export function parseFlow(raw: string | null | undefined): Flow {
  if (!raw) return blankFlow();
  try {
    const r = cleanFlow(JSON.parse(raw));
    return "error" in r ? blankFlow() : r.flow;
  } catch { return blankFlow(); }
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const list = (v: unknown, max: number): string[] | null => {
  if (!Array.isArray(v) || v.length > LIMITS.rules) return null;
  const out: string[] = [];
  for (const x of v) { const s = str(x, max); if (s === null) return null; if (s.trim()) out.push(s.trim()); }
  return out;
};

/** Checks a flow sent by the screen. Step order is the array order; ids are kept so edits stay stable. */
export function cleanFlow(b: any): { flow: Flow } | { error: string } {
  if (!b || typeof b !== "object") return { error: "Send the flow." };
  if (!Array.isArray(b.steps) || b.steps.length < 1 || b.steps.length > LIMITS.steps) return { error: `A flow has 1 to ${LIMITS.steps} steps.` };
  const seen = new Set<string>();
  const steps: FlowStep[] = [];
  for (const s of b.steps) {
    const id = str(s?.id, 20), name = str(s?.name, LIMITS.name), when = str(s?.when, LIMITS.when), does = str(s?.does, LIMITS.does), next = str(s?.next, LIMITS.next);
    if (!id || !/^[a-z0-9-]+$/.test(id) || seen.has(id)) return { error: "Each step needs its own short id." };
    if (name === null || !name.trim()) return { error: "Every step needs a name." };
    if (when === null || does === null || next === null) return { error: "A step text is too long." };
    seen.add(id);
    steps.push({ id, name: name.trim(), when, does, next });
  }
  const always = list(b.always, LIMITS.rule), never = list(b.never, LIMITS.rule);
  if (!always || !never) return { error: `Rules: up to ${LIMITS.rules}, each up to ${LIMITS.rule} characters.` };
  const style = str(b.style ?? "", LIMITS.style);
  if (style === null) return { error: "The conversation style is too long." };
  const tools: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(b.tools ?? {})) {
    if (!TOOL_IDS.has(k) || typeof v !== "boolean") return { error: "Unknown tool." };
    tools[k] = v;
  }
  const template = typeof b.template === "string" && templateOf(b.template) ? b.template : null;
  return { flow: { template, steps, always, never, style, tools } };
}
