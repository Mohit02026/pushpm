import { MarketingNav } from "@/components/marketing/MarketingNav";
import { Footer } from "@/components/marketing/Footer";

export default function TermsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <MarketingNav />
      <main className="mx-auto flex-1 max-w-2xl px-6 py-16">
        <h1 className="mb-4 text-2xl font-semibold text-text-primary">Terms of Service</h1>
        <p className="text-text-secondary">
          By using Pushpromo, you agree to use the platform responsibly and in accordance with
          the content and publishing policies of any connected third-party services.
        </p>
      </main>
      <Footer />
    </div>
  );
}
