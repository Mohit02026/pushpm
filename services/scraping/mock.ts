export type ScrapedLinkData = {
  url: string;
  title: string;
  snippet: string;
  type: string;
};

const TEMPLATES = [
  { slug: "about", type: "page", title: "About Us", snippet: "Learn about our mission, team, and values." },
  { slug: "services", type: "page", title: "Our Services", snippet: "An overview of the services we offer to clients." },
  { slug: "blog/getting-started", type: "article", title: "Getting Started Guide", snippet: "A practical guide for newcomers looking to get up to speed." },
  { slug: "blog/industry-trends", type: "article", title: "Industry Trends to Watch", snippet: "A roundup of the trends shaping the industry this year." },
  { slug: "faq", type: "page", title: "Frequently Asked Questions", snippet: "Answers to the questions we hear most often from customers." },
  { slug: "testimonials", type: "page", title: "Customer Testimonials", snippet: "Real feedback from customers about their experience." },
];

function randomDelay() {
  return new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 600));
}

export async function scrapeSourceMock(domain: string): Promise<ScrapedLinkData[]> {
  await randomDelay();

  return TEMPLATES.map((template) => ({
    url: `https://${domain}/${template.slug}`,
    title: template.title,
    snippet: template.snippet,
    type: template.type,
  }));
}
