"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { PAGE_SCROLL_TO_BOTTOM } from "../animationProgress";
import "./PageScrollControls.css";

type PageScrollControlsProps = {
  reducedMotion: boolean;
};

export default function PageScrollControls({
  reducedMotion,
}: PageScrollControlsProps) {
  const controlsRef = useRef<HTMLElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    let frame = 0;
    let lastLift = -1;
    const update = () => {
      frame = 0;
      const wordmark = document.querySelector<HTMLElement>(".petrolero-site-footer-wordmark");
      const baseBottom = Number.parseFloat(window.getComputedStyle(controls).bottom) || 0;
      const rect = wordmark?.getBoundingClientRect();
      const lift = rect && rect.height > 0 && rect.bottom > 0
        ? Math.max(0, Math.ceil(window.innerHeight - baseBottom - rect.top + 12))
        : 0;

      if (lift !== lastLift) {
        controls.style.setProperty("--footer-lift", `${lift}px`);
        lastLift = lift;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    const wordmark = document.querySelector(".petrolero-site-footer-wordmark");
    if (wordmark) observer.observe(wordmark);

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      controls.style.removeProperty("--footer-lift");
    };
  }, [pathname]);

  const goTo = (position: "top" | "bottom") => {
    if (position === "bottom") window.dispatchEvent(new Event(PAGE_SCROLL_TO_BOTTOM));

    const top =
      position === "top"
        ? 0
        : Math.max(
            document.documentElement.scrollHeight,
            document.body.scrollHeight,
          ) - window.innerHeight;

    window.scrollTo({
      top: Math.max(0, top),
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <nav ref={controlsRef} className="petrolero-page-scroll" aria-label="Быстрая прокрутка страницы">
      <button
        className="petrolero-page-scroll-button petrolero-page-scroll-button--top"
        type="button"
        onClick={() => goTo("top")}
        aria-label="В начало страницы"
        title="В начало страницы"
      >
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5.5 15.5 12 9l6.5 6.5" />
          <path d="M5.5 10.5 12 4l6.5 6.5" />
        </svg>
      </button>

      <span className="petrolero-page-scroll-divider" aria-hidden="true" />

      <button
        className="petrolero-page-scroll-button petrolero-page-scroll-button--bottom"
        type="button"
        onClick={() => goTo("bottom")}
        aria-label="В конец страницы"
        title="В конец страницы"
      >
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m5.5 8.5 6.5 6.5 6.5-6.5" />
          <path d="m5.5 13.5 6.5 6.5 6.5-6.5" />
        </svg>
      </button>
    </nav>
  );
}
