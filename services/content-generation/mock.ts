import type { PersonaContext } from "./types";

function pick<T>(items: T[], fallback: T): T {
  if (items.length === 0) return fallback;
  return items[Math.floor(Math.random() * items.length)];
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const BLOG_HEADLINE_TEMPLATES = [
  (topic: string) => `Why ${topic} Is the Conversation Everyone in ${"{name}"} Should Be Having`,
  (topic: string) => `Beyond the Basics: What ${topic} Really Means for ${"{name}"}`,
  (topic: string) => `The Case for ${topic}: An Inside Look at ${"{name}"}'s Approach`,
];

export async function generateBlogPostMock(persona: PersonaContext) {
  await delay(500);

  const topic = pick(persona.contentTopics, persona.primaryInterests[0] ?? "our industry");
  const headline = pick(BLOG_HEADLINE_TEMPLATES, BLOG_HEADLINE_TEMPLATES[0])(topic).replace(
    "{name}",
    persona.name
  );
  const trait = pick(persona.keyTraits, "thoughtful");

  const excerpt = `A ${persona.preferredTone} look at ${topic.toLowerCase()}, and why it matters for ${persona.name}.`;
  const body = [
    `${persona.description} approaches ${topic.toLowerCase()} with a ${trait} perspective that sets it apart.`,
    `In this piece, we unpack what ${topic.toLowerCase()} means in practice, why it deserves more attention, and how it connects to the broader work ${persona.name} does every day.`,
    `The takeaway: ${topic.toLowerCase()} isn't a trend to watch from the sidelines — it's a lens worth applying directly to how ${persona.name} shows up for its audience.`,
  ].join("\n\n");

  return {
    title: headline,
    excerpt,
    body,
    tags: [topic, ...persona.primaryInterests.slice(0, 2)],
    readMinutes: 4 + Math.floor(Math.random() * 4),
  };
}

const SOCIAL_TEMPLATES: Record<string, (persona: PersonaContext, topic: string) => { hook: string; body: string }> = {
  instagram: (persona, topic) => ({
    hook: `Let's talk about ${topic.toLowerCase()} for a second.`,
    body: `Let's talk about ${topic.toLowerCase()} for a second. At ${persona.name}, it's not just a buzzword — it's something we think about daily. ${
      persona.keyTraits[0] ? `Being ${persona.keyTraits[0]} means we can't ignore it.` : ""
    } What's your take? 👇`,
  }),
  facebook: (persona, topic) => ({
    hook: `What does ${topic.toLowerCase()} mean for you?`,
    body: `What does ${topic.toLowerCase()} mean for you? Here at ${persona.name}, we've been thinking about it a lot lately${
      persona.keyTraits[0] ? ` — being ${persona.keyTraits[0]} shapes how we see it` : ""
    }. Tell us what you think in the comments.`,
  }),
  twitter: (persona, topic) => ({
    hook: `${topic} isn't optional anymore.`,
    body: `${topic} isn't optional anymore. ${persona.name} is leaning in — here's why you should too.`,
  }),
  linkedin: (persona, topic) => ({
    hook: `Three things ${persona.name} has learned about ${topic.toLowerCase()}.`,
    body: `Three things ${persona.name} has learned about ${topic.toLowerCase()}:\n\n1. It's more foundational than most teams treat it.\n2. The ${persona.preferredTone} approach beats the generic one.\n3. Consistency compounds faster than intensity.\n\nWhat would you add?`,
  }),
};

export async function generateSocialPostMock(persona: PersonaContext, platform: string) {
  await delay(400);

  const topic = pick(persona.contentTopics, persona.primaryInterests[0] ?? "our work");
  const template = SOCIAL_TEMPLATES[platform] ?? SOCIAL_TEMPLATES.twitter;
  const { hook, body } = template(persona, topic);

  return {
    hook,
    body,
    hashtags: [topic.replace(/\s+/g, ""), persona.name.replace(/\s+/g, "")],
  };
}

const NEWS_CATEGORIES = [
  "Industry Trends",
  "Product Updates",
  "Competitor Watch",
  "Customer Stories",
  "Regulatory",
  "Talent & Culture",
  "Market Data",
];

export async function generateNewsEditionMock(persona: PersonaContext) {
  const start = Date.now();
  await delay(300 + Math.random() * 400);

  const activeCategoryCount = Math.random() < 0.7 ? 0 : 1 + Math.floor(Math.random() * 3);
  const items = Array.from({ length: activeCategoryCount }, () => {
    const category = pick(NEWS_CATEGORIES, NEWS_CATEGORIES[0]);
    const topic = pick(persona.contentTopics, persona.primaryInterests[0] ?? "the industry");
    return {
      category,
      headline: `What's new in ${topic.toLowerCase()} this week`,
      summary: `A quick roundup relevant to ${persona.name}'s focus on ${topic.toLowerCase()}.`,
    };
  });

  return {
    items,
    itemCount: items.length,
    durationMs: Date.now() - start,
  };
}
