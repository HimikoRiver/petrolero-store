"use client";

import { useLayoutEffect, useRef } from "react";
import { PAGE_SCROLL_TO_BOTTOM } from "../animationProgress";
import Image from "next/image";
import "./BrandStory.css";
import { PARAGRAPHS } from "./copy";
import AdvantagesSection from "../advantages/AdvantagesSection";
import StoryOilFlow from "./StoryOilFlow";

type BrandStoryProps = {
  reducedMotion: boolean;
};

/* Stable indexes keep the original continuous character-by-character
   reveal across all three paragraphs, including natural line wrapping. */
let indexCounter = 0;
const LETTERS = PARAGRAPHS.map((paragraph) =>
  paragraph.split(" ").map((word) => ({
    glyphs: Array.from(word).map((character) => ({
      character,
      index: indexCounter++,
    })),
  })),
);
const LETTER_COUNT = indexCounter;
const FEATURES = [
  { number: "01", title: "ИССЛЕДОВАНИЯ И РАЗРАБОТКИ", icon: "/home/images/icons/petrolero-flask-icon.webp?v=d6e5e37b", description: "Изучаем процессы внутри двигателя и свойства компонентов моторных масел." },
  { number: "02", title: "СОВРЕМЕННЫЕ ТЕХНОЛОГИИ", icon: "/home/images/icons/petrolero-gear-icon.webp?v=3e2268bb", description: "Используем современные компоненты при разработке масел и присадок." },
  { number: "03", title: "ЗАЩИТА И НАДЁЖНОСТЬ", icon: "/home/images/icons/petrolero-shield-icon.webp?v=3b3d18e7", description: "Помогаем уменьшать трение и износ и поддерживать стабильную работу двигателя." },
] as const;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
// Keep the reveal through this page visit, but start fresh on a full reload.
let storyProgress = 0;

export default function BrandStory({ reducedMotion }: BrandStoryProps) {
  const introRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const intro = introRef.current;
    const panel = panelRef.current;
    if (!intro || !panel) return;

    const glyphs = Array.from(
      intro.querySelectorAll<HTMLSpanElement>(".petrolero-story-glyph"),
    );
    let frame = 0;
    let highestProgress = storyProgress;
    let lastPainted = -1;
    const skipMotion = reducedMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!skipMotion && highestProgress < 1) {
      intro.dataset.revealing = "true";
    }

    const update = (finish = false) => {
      frame = 0;
      if (lastPainted === 1) return;
      const slot = intro.getBoundingClientRect();
      const pinDistance = Math.max(0, intro.offsetHeight - panel.offsetHeight);
      const entryDistance = window.innerHeight * 0.18;
      const revealProgress = clamp01(
        (entryDistance - slot.top) / (entryDistance + pinDistance),
      );
      const nextProgress = Math.max(highestProgress, skipMotion || finish ? 1 : revealProgress);
      if (nextProgress > highestProgress) {
        highestProgress = nextProgress;
        storyProgress = highestProgress;
      }

      if (highestProgress !== lastPainted) {
        lastPainted = highestProgress;
        const edge = 3.2;
        const head = highestProgress * (LETTER_COUNT + edge);
        glyphs.forEach((glyph, index) => {
          const lit = clamp01((head - index) / edge);
          const red = Math.round(143 + 102 * lit);
          const green = Math.round(143 + 100 * lit);
          const blue = Math.round(147 + 95 * lit);
          glyph.style.color = `rgb(${red} ${green} ${blue})`;
        });
      }

      if (highestProgress === 1 && intro.dataset.revealing) {
        const panelTop = panel.getBoundingClientRect().top;
        delete intro.dataset.revealing;
        // Preserve the visible content position when the temporary scroll space collapses.
        const shift = panel.getBoundingClientRect().top - panelTop;
        if (shift && window.scrollY > 0) {
          window.scrollBy({ top: shift, behavior: "instant" });
        }
      }
    };

    const schedule = () => {
      if (!frame && lastPainted !== 1) frame = requestAnimationFrame(() => update());
    };

    // Finish before the navigation control measures the bottom of the page.
    const finishReveal = () => {
      if (frame) cancelAnimationFrame(frame);
      update(true);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    window.addEventListener(PAGE_SCROLL_TO_BOTTOM, finishReveal);
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(panel);

    return () => {
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.removeEventListener(PAGE_SCROLL_TO_BOTTOM, finishReveal);
      resizeObserver.disconnect();
      if (frame) cancelAnimationFrame(frame);
      delete intro.dataset.revealing;
    };
  }, [reducedMotion]);

  return (
    <section
      id="company"
      className="petrolero-story"
      aria-label="О компании Petrolero"
    >
      <div ref={introRef} className="petrolero-story-intro">
        <div ref={panelRef} className="petrolero-story-panel">
          <div className="petrolero-story-content">
            <StoryOilFlow reducedMotion={reducedMotion} />
            <div className="petrolero-story-copy">
              <p className="petrolero-story-eyebrow">О КОМПАНИИ</p>
              <h2 className="petrolero-story-title">
                <span>БОЛЬШЕ, ЧЕМ</span>
                <span>ПРОСТО <em>МАСЛО</em></span>
              </h2>
              <div className="petrolero-story-description">
                {LETTERS.map((words, paragraphIndex) => (
                  <p
                    key={paragraphIndex}
                    className="petrolero-story-paragraph"
                    aria-label={PARAGRAPHS[paragraphIndex]}
                  >
                    {words.map(({ glyphs }, wordIndex) => (
                      <span key={wordIndex}>
                        <span className="petrolero-story-word" aria-hidden="true">
                          {glyphs.map(({ character, index }) => (
                            <span className="petrolero-story-glyph" key={index}>
                              {character}
                            </span>
                          ))}
                        </span>
                        {wordIndex < words.length - 1 ? " " : null}
                      </span>
                    ))}
                  </p>
                ))}
              </div>
              <div className="petrolero-story-features">
                {FEATURES.map((feature) => (
                  <article className="petrolero-story-feature" key={feature.number}>
                    <span className="petrolero-story-feature-number">{feature.number}</span>
                    <div className="petrolero-story-feature-heading">
                      <Image src={feature.icon} alt="" width={724} height={724} sizes="(max-width: 620px) 54px, 46px" className="petrolero-story-feature-icon" />
                      <h3>{feature.title}</h3>
                    </div>
                    <p>{feature.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <AdvantagesSection />
    </section>
  );
}
