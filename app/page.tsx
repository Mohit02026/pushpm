import { MarketingNav } from "@/components/marketing/MarketingNav";
import { Hero } from "@/components/marketing/Hero";
import { TryItDemo } from "@/components/marketing/TryItDemo";
import { StatsBar } from "@/components/marketing/StatsBar";
import { ProblemSolution } from "@/components/marketing/ProblemSolution";
import { PersonaCoreSteps } from "@/components/marketing/PersonaCoreSteps";
import { FeaturesGrid } from "@/components/marketing/FeaturesGrid";
import { Testimonials } from "@/components/marketing/Testimonials";
import { FinalCta } from "@/components/marketing/FinalCta";
import { Footer } from "@/components/marketing/Footer";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <MarketingNav />
      <Hero />
      <TryItDemo />
      <StatsBar />
      <ProblemSolution />
      <PersonaCoreSteps />
      <FeaturesGrid />
      <Testimonials />
      <FinalCta />
      <Footer />
    </div>
  );
}
