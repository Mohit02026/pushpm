import { MarketingNav } from "@/components/marketing/MarketingNav";
import { Footer } from "@/components/marketing/Footer";

export default function PrivacyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <MarketingNav />
      <main className="mx-auto flex-1 max-w-2xl px-6 py-16">
        <h1 className="mb-4 text-2xl font-semibold text-text-primary">Privacy Policy</h1>
        <p className="text-text-secondary">
          We collect only the information needed to operate your account and personas — your
          email, persona configuration, and generated content. We do not sell your data to
          third parties.
        </p>
      </main>
      <Footer />
    </div>
  );
}
