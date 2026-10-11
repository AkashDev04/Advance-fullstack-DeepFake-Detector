import { Nav } from "../components/landing/Nav";
import { Hero } from "../components/landing/Hero";
import { Problem } from "../components/landing/Problem";
import { HowItWorks } from "../components/landing/HowItWorks";
import { Explainability } from "../components/landing/Explainability";
import { SupplementarySignals } from "../components/landing/SupplementarySignals";
import { Limitations } from "../components/landing/Limitations";
import { TechStrip } from "../components/landing/TechStrip";
import { Performance } from "../components/landing/Performance";
import { Faq } from "../components/landing/Faq";
import { CtaBanner, Footer } from "../components/landing/Footer";
import { Reveal } from "../components/common/Reveal";
import "../styles/landing.css";

export function Landing() {
  return (
    <div className="landing">
      <Nav />
      <Hero />
      <Reveal><Problem /></Reveal>
      <Reveal><HowItWorks /></Reveal>
      <Reveal><Explainability /></Reveal>
      <Reveal><SupplementarySignals /></Reveal>
      <Reveal><Performance /></Reveal>
      <Reveal><Limitations /></Reveal>
      <Reveal><Faq /></Reveal>
      <Reveal><TechStrip /></Reveal>
      <Reveal><CtaBanner /></Reveal>
      <Footer />
    </div>
  );
}
