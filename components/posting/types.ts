import type { PostingSettingsInput } from "@/services/posting-settings/schemas";

export type SetField = <K extends keyof PostingSettingsInput>(key: K, value: PostingSettingsInput[K]) => void;

export type SectionProps = { values: PostingSettingsInput; setField: SetField };
