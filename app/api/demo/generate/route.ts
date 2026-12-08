import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { z } from "zod";
import { generateSocialPost } from "@/services/content-generation";

const NICHES = ["Tech / SaaS", "Lifestyle", "Finance", "Health", "E-commerce", "Education"] as const;

const demoSchema = z.object({
  mode: z.enum(["personal", "business"]),
  handle: z.string().trim().min(1, "Enter a handle").max(50),
  niche: z.enum(NICHES),
});

export async function POST(request: Request) {
  const body = await readJsonBody(request).catch((err: unknown) => {
    if (err instanceof BadRequestError) return null;
    throw err;
  });
  const parsed = demoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { mode, handle, niche } = parsed.data;
  const context = {
    name: handle,
    description: `A ${mode} ${niche} account`,
    preferredTone: mode === "business" ? "professional" : "casual",
    contentTopics: [niche],
    keyTraits: [mode === "business" ? "authoritative" : "relatable"],
    primaryInterests: [niche],
  };

  const post = await generateSocialPost(context, "instagram");
  return NextResponse.json(post);
}
