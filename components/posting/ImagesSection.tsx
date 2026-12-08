import { Textarea } from "@/components/ui/Textarea";
import { LIMITS } from "@/services/posting-settings/schemas";
import { PaletteEditor } from "./PaletteEditor";
import { SettingsSection } from "./SettingsSection";
import type { SectionProps } from "./types";

export function ImagesSection({ values, setField }: SectionProps) {
  return (
    <SettingsSection title="Images" description="The look every concept image should follow.">
      <Textarea
        label="Image style"
        name="imageStyle"
        value={values.imageStyle}
        maxLength={LIMITS.imageStyle}
        onChange={(e) => setField("imageStyle", e.target.value)}
        placeholder="Medium, mood, lighting, composition"
      />
      <div className="flex flex-col gap-1.5">
        <Textarea
          label="Visual anchors"
          name="visualAnchors"
          rows={3}
          value={values.visualAnchors}
          maxLength={LIMITS.visualAnchors}
          onChange={(e) => setField("visualAnchors", e.target.value)}
          placeholder="Things that always appear in the image"
        />
        <p className="text-sm text-text-secondary">
          Things that must appear in every concept image, for example the product or tool your business is about.
        </p>
      </div>
      <Textarea
        label="Things to avoid in images"
        name="imageAvoid"
        rows={3}
        value={values.imageAvoid}
        maxLength={LIMITS.imageAvoid}
        onChange={(e) => setField("imageAvoid", e.target.value)}
        placeholder="Text overlays, faces, logos of other brands"
      />
      <PaletteEditor palette={values.palette} onChange={(palette) => setField("palette", palette)} />
      <Textarea
        label="Scene library"
        name="sceneLibrary"
        value={values.sceneLibrary}
        maxLength={LIMITS.sceneLibrary}
        onChange={(e) => setField("sceneLibrary", e.target.value)}
        placeholder="Reusable scene ideas, one per line"
      />
    </SettingsSection>
  );
}
