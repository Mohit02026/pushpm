import { MarketingNav } from "@/components/marketing/MarketingNav";
import { Footer } from "@/components/marketing/Footer";

export default function PrivacyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <MarketingNav />
      <main className="mx-auto flex-1 max-w-2xl px-6 py-16">
        <h1 className="mb-4 text-2xl font-semibold text-text-primary">Privacy Policy</h1>
        <p className="text-text-secondary">
          This is a demo project built as a functional clone of an existing product for
          educational purposes. No real user data is processed beyond what is required to run
          this local application.
        </p>
      </main>
      <Footer />
    </div>
  );
}
