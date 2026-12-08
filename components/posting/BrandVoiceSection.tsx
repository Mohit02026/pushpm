import { Select } from "@/components/ui/Select";
import { TagInput } from "@/components/ui/TagInput";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/Toggle";
import { LIMITS, MAX_HASHTAGS, spellingOptions } from "@/services/posting-settings/schemas";
import { SettingsSection } from "./SettingsSection";
import type { SectionProps } from "./types";

function cleanTags(tags: string[]): string[] {
  const cleaned = tags
    .map((tag) => tag.replace(/[^A-Za-z0-9_]/g, "").toLowerCase().slice(0, 40))
    .filter(Boolean);
  return [...new Set(cleaned)].slice(0, MAX_HASHTAGS);
}

export function BrandVoiceSection({ values, setField }: SectionProps) {
  return (
    <SettingsSection title="Brand and voice" description="How captions should sound and what they may say.">
      <Textarea
        label="Brand context"
        name="brandContext"
        value={values.brandContext}
        maxLength={LIMITS.brandContext}
        onChange={(e) => setField("brandContext", e.target.value)}
        placeholder="Who the company is, who it serves, what it does"
      />
      <Textarea
        label="Voice examples"
        name="voiceExamples"
        value={values.voiceExamples}
        maxLength={LIMITS.voiceExamples}
        onChange={(e) => setField("voiceExamples", e.target.value)}
        placeholder="A few real captions that sound right"
      />
      <Textarea
        label="Brand rules"
        name="brandRules"
        value={values.brandRules}
        maxLength={LIMITS.brandRules}
        onChange={(e) => setField("brandRules", e.target.value)}
        placeholder="Extra caption rules, one per line"
      />
      <Textarea
        label="Banned words"
        name="bannedWords"
        rows={2}
        value={values.bannedWords}
        maxLength={LIMITS.bannedWords}
        onChange={(e) => setField("bannedWords", e.target.value)}
        placeholder="Words or phrases captions must never use"
      />
      <TagInput
        label="Always-on hashtags"
        name="alwaysHashtags"
        value={values.alwaysHashtags}
        onChange={(tags) => setField("alwaysHashtags", cleanTags(tags))}
        helperText={`Up to ${MAX_HASHTAGS}. Letters, numbers and underscores only, saved in lowercase.`}
      />
      <Select
        label="Spelling"
        name="spelling"
        options={spellingOptions}
        value={values.spelling}
        onChange={(e) => setField("spelling", e.target.value as (typeof spellingOptions)[number])}
      />
      <Toggle
        label="Allow mentioning services or products in captions"
        description="When off, captions stay on the topic and do not name what the company sells."
        checked={values.allowServiceMentions}
        onChange={(checked) => setField("allowServiceMentions", checked)}
      />
      <Toggle
        label="Allow calls to action"
        description="When off, captions never ask readers to buy, book, call or click."
        checked={values.allowCallToAction}
        onChange={(checked) => setField("allowCallToAction", checked)}
      />
    </SettingsSection>
  );
}
