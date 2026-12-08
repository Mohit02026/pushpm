// Ops: writes OptiOpto's brand, voice and image rules into PostingSettings for SEED_PERSONA_ID (or
// GHL_DEFAULT_PERSONA_ID). The generators are company-agnostic and read these fields, so this script
// is what makes them sound like OptiOpto. Re-running overwrites the same fields.
import { prisma } from "@/lib/prisma";

const SLOTS = [2, 5].flatMap((day) => [
  { day, time: "08:30", platform: "instagram" },
  { day, time: "09:00", platform: "facebook" },
  { day, time: "09:30", platform: "linkedin" },
]);

const settings = {
  timezone: "Asia/Kolkata",
  slots: SLOTS,
  spelling: "en-US",
  allowServiceMentions: false,
  allowCallToAction: false,
  alwaysHashtags: ["independentoptometry", "optiopto"],
  bannedWords: "leverage, utilize, seamless, robust, cutting-edge, game-changing, synergy, empower, unlock, holistic, delve, dive into",
  brandContext: `OptiOpto helps independent optometry practices stay independent by taking over administrative work (filling schedules, maximizing vendor rebates, day-to-day operations) so owners can stay in the exam room. Audience: practice owners, optometrists and opticians.
Recurring ideas: independence versus corporate or private-equity consolidation ("staying independent doesn't have to mean selling out"), margin pressure, the hidden cost of admin work, autonomy, scaling without selling, technology as an ally, the exam room as a place of craft, sustainable frames and materials.`,
  voiceExamples: `Most 'sustainable' frames are just greenwashing with better marketing. As practice owners, we see the behind-the-scenes: the flimsy hinges, the coatings that peel after three months. How are you vetting the sustainability claims of your frame vendors this year?
That "confidential" email from private equity sitting in your inbox is a trap disguised as a life raft. You didn't spend seven years in school to become a middle manager in a corporate machine.`,
  brandRules: `Voice: practitioner-to-practitioner. "We" means independent practices. Open with a sharp, specific, slightly contrarian line that takes a stance. Add one or two concrete insider details a practice owner would recognise (a hinge, a Tuesday afternoon, a stack of vendor forms). Short pivot sentence, reflective close, ONE direct question.
Do not invent statistics, prices, named brands, customer stories or results. Do not claim anything about the writer's own practice or habits; speak about independent practices in general, address the reader as "you", or paint a generic scene. Plain text only, never Unicode bold or italic letters. Never use contrast framing in any form ("X is not Y, it is Z", "doesn't mean X, it means Y", "less about X, more about Y", "not just X"): state only what something is.
Never name a weekday as when the reader reads (posts go out on any day); use "a weekday afternoon". Do not state specifics about how deals, charts, billing or regulations work. Each paragraph adds a new idea, no restating, no vague aphorisms, exactly one question at the end.
Emoji: at most two, only glasses or a leaf.`,
  visualAnchors: "a pair of eyeglasses, a free-standing phoropter (the lens-testing instrument) on a table or stand, an optometric exam chair on its own, a wall display of eyeglass frames, or a lens",
  imageAvoid: "text, logos, brand marks, engraving or lettering of any kind; hands holding objects; close-up faces; cartoon or 3D-render looks; stock-photo smiles; neon or oversaturated colours; red-orange colour skew; an instrument arm attached to a chair or any detached instrument part floating in the frame; abstract objects used as metaphors (stacked boxes, spheres, doors, stairs, generic armchairs, empty rooms)",
  palette: [
    { color: "#DCB88F", weight: 0.8 },
    { color: "#B79875", weight: 0.6 },
    { color: "#775539", weight: 0.5 },
    { color: "#693C1D", weight: 0.4 },
    { color: "#2A465D", weight: 0.3 },
  ],
  imageStyle: `Brand feel: capable, craft-minded, independent, optimistic, slightly defiant; never corporate-cold, cute or clinical. One hero subject, hard directional light with visible shadow shapes, atmosphere (dust, haze) in the light, real materials (stone, wood, steel, glass), shallow depth of field. Warm golden honey and amber dominate (about 65%); the concept scenes may add deep slate blue and dusk blue. The amber is golden honey, never red-orange. Photoreal editorial look. Compose for a mobile feed, safe margins for square and 4:5 crops.`,
  sceneLibrary: `Product still-life (craft, materials, sustainability, quality): one hero pair of eyeglasses on travertine, aged oak, marble, brushed steel or dark slate; brass lens rings and a precision screwdriver on a slate workbench.
Concept scenes, always inside or next to an independent optometry practice and always containing an eye-care anchor:
- Independence / autonomy: a lit independent clinic at dusk seen through its glass front, a lab-coated optometrist from behind beside a phoropter, a larger tower under construction far behind.
- Consolidation / private equity: a quiet exam lane with a phoropter in warm light, a steel-and-glass tower rising outside the window.
- Admin burden: a reception counter buried in stacks of paper beside a pair of eyeglasses and a lamp, long shadows.
- Scheduling / full chair: a warm optometric exam chair on its own in morning sun, a paper appointment book with only blank ruled lines on the counter.
- Margins / rebates / analytics: an optical shop frame wall lit at dusk, one shelf of amber frames glowing, a tablet showing abstract rising blue lines.
- Technology / AI: eyeglasses on a worn leather desk, a faint blue circuit pattern reflected in the lens, a phoropter blurred behind.
- Precision / craft: a phoropter lit by one beam in a dark room.
- Strategy: eyeglasses and a brass instrument on a map by lantern light.`,
};

async function main() {
  const personaId = (process.env.SEED_PERSONA_ID ?? process.env.GHL_DEFAULT_PERSONA_ID)!;
  if (!personaId) throw new Error("SEED_PERSONA_ID or GHL_DEFAULT_PERSONA_ID is required");
  await prisma.postingSettings.upsert({ where: { personaId }, create: { personaId, ...settings }, update: settings });
  console.log("OptiOpto posting settings written for", personaId);
}
main().then(() => prisma.$disconnect()).catch((e) => { console.error("FAILED", e instanceof Error ? e.message : e); process.exit(1); });
