
"use client";

import { useLayoutEffect, useRef } from "react";
import { useHeaderState } from "@/components/layout/header/HeaderStateProvider";
import HeroSection from "./hero/HeroSection";
import BrandStory from "./story/BrandStory";
import SteelSection from "./steel/SteelSection";
import MolecularSection from "../molecules/MolecularSection";
import TechnologySection from "./technology/TechnologySection";
import ContactsSection from "./contacts/ContactsSection";
import OilDropletDivider from "./transition/OilDropletDivider";
import SiteFooter from "@/components/layout/footer/SiteFooter";
import useReducedMotion from "@/hooks/useReducedMotion";
import { readAnimationProgress, saveAnimationProgress } from "./animationProgress";

export default function HomePage() {
  const steelRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const { homePhase: phase, setHomePhase } = useHeaderState();
  const introStartedHere = useRef<boolean | null>(null);

  useLayoutEffect(() => {
    if (introStartedHere.current === null) {
      introStartedHere.current = readAnimationProgress("intro") === 0;
      // Claim the intro at the first visit, even if navigation interrupts it.
      saveAnimationProgress("intro", 1);
    }
    if (!introStartedHere.current || reducedMotion ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        window.scrollY > window.innerHeight * 0.35) {
      introStartedHere.current = false;
      setHomePhase(3);
      return;
    }

    setHomePhase(0);
    const timers = [
      setTimeout(() => setHomePhase(1), 450),
      setTimeout(() => setHomePhase(2), 2300),
      setTimeout(() => {
        introStartedHere.current = false;
        setHomePhase(3);
      }, 3300),
    ];

    return () => {
      timers.forEach(clearTimeout);
      setHomePhase(3);
    };
  }, [reducedMotion, setHomePhase]);

  const scrollToSteel = () =>
    steelRef.current?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });

  return (
    <>
      <main className="petrolero-home">
      <HeroSection
        phase={phase}
        reducedMotion={reducedMotion}
        onNext={scrollToSteel}
      />

      <div ref={steelRef}>
        <SteelSection reducedMotion={reducedMotion} />
      </div>

      <BrandStory reducedMotion={reducedMotion} />

      <MolecularSection />

      <TechnologySection reducedMotion={reducedMotion} />

      <OilDropletDivider reducedMotion={reducedMotion} />

      <ContactsSection />
      </main>
      <SiteFooter />
    </>
  );
}
