"use client";

import { useMemo } from "react";
import { Select } from "@/components/ui/Select";
import { SettingsSection } from "./SettingsSection";
import { SlotEditor } from "./SlotEditor";
import type { SectionProps } from "./types";

export function ScheduleSection({ values, setField }: SectionProps) {
  const zones = useMemo(() => {
    const all = Intl.supportedValuesOf("timeZone");
    return all.includes(values.timezone) ? all : [values.timezone, ...all];
  }, [values.timezone]);

  return (
    <SettingsSection title="Schedule" description="Time zone and weekly posting slots.">
      <Select
        label="Time zone"
        name="timezone"
        options={zones}
        value={values.timezone}
        onChange={(e) => setField("timezone", e.target.value)}
        className="w-full"
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-text-primary">Weekly posting slots</span>
        <SlotEditor slots={values.slots} onChange={(slots) => setField("slots", slots)} />
      </div>
    </SettingsSection>
  );
}
