
"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { readAnimationProgress, saveAnimationProgress } from "../animationProgress";
import EngineAnnotations from "./EngineAnnotations";
import { ENGINE_NOTES } from "./technologyData";
import "./TechnologySection.css";

const VIDEO_SRC = "/home/video/heroOilmotor.webm";

function loadEngineVideo(video: HTMLVideoElement) {
  if (!video.hasAttribute("src")) video.src = VIDEO_SRC;
}

export default function TechnologySection({
  reducedMotion = false,
}: {
  reducedMotion?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const explicitlyPausedRef = useRef(false);

  const [paused, setPaused] = useState(true);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);
  const [restoredCount, setRestoredCount] = useState(0);
  const revealedRef = useRef(0);
  const [videoError, setVideoError] = useState(false);

  useLayoutEffect(() => {
    const count = Math.min(ENGINE_NOTES.length, Math.floor(readAnimationProgress("engine-notes")));
    revealedRef.current = count;
    // Restore before paint to avoid replaying the previously completed reveal.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRevealedCount(count);
    setRestoredCount(count);
  }, []);

  const revealThrough = useCallback((count: number) => {
    if (count <= revealedRef.current) return;
    revealedRef.current = count;
    saveAnimationProgress("engine-notes", count);
    setRevealedCount(count);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const video = videoRef.current;

    if (!stage || !video) return;

    let isMounted = true;
    const compact = window.matchMedia("(max-width: 900px)");
    let inView = false;
    let revealTimer: ReturnType<typeof setTimeout> | null = null;
    const stopReveal = () => {
      if (revealTimer !== null) clearTimeout(revealTimer);
      revealTimer = null;
    };
    const startReveal = () => {
      if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        revealThrough(ENGINE_NOTES.length);
        return;
      }
      if (!compact.matches || !inView || revealTimer !== null ||
          revealedRef.current >= ENGINE_NOTES.length) return;
      const step = () => {
        revealTimer = null;
        if (!isMounted || !compact.matches) return;
        revealThrough(revealedRef.current + 1);
        if (revealedRef.current < ENGINE_NOTES.length) revealTimer = setTimeout(step, 260);
      };
      revealTimer = setTimeout(step, 100);
    };
    const onBreakpoint = () => {
      if (!compact.matches) stopReveal();
      else startReveal();
    };
    compact.addEventListener("change", onBreakpoint);
    if (reducedMotion) revealThrough(ENGINE_NOTES.length);

    const prefetch = reducedMotion ? null : new IntersectionObserver(
      ([entry], lazyObserver) => {
        if (!entry.isIntersecting) return;
        loadEngineVideo(video);
        lazyObserver.disconnect();
      },
      { rootMargin: "300px 0px" },
    );
    prefetch?.observe(stage);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!isMounted) return;

        inView = entry.isIntersecting;
        if (inView) {
          startReveal();
          if (!explicitlyPausedRef.current && !reducedMotion) {
            loadEngineVideo(video);
            void video.play().catch(() => {
              if (isMounted) setPaused(true);
            });
          }
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(stage);

    return () => {
      isMounted = false;
      observer.disconnect();
      prefetch?.disconnect();
      compact.removeEventListener("change", onBreakpoint);
      stopReveal();
      video.pause();
    };
  }, [reducedMotion, revealThrough]);

  const updateTimeline = () => {
    if (window.matchMedia("(max-width: 900px)").matches) return;
    const seconds = videoRef.current?.currentTime ?? 0;

    const count = ENGINE_NOTES.filter(
      (note) => seconds >= note.time
    ).length;

    revealThrough(count);
  };

  const togglePlayback = () => {
    const video = videoRef.current;

    if (!video) return;

    if (video.paused) {
      explicitlyPausedRef.current = false;
      setManuallyPaused(false);
      loadEngineVideo(video);

      void video.play().catch(() => setPaused(true));
    } else {
      explicitlyPausedRef.current = true;
      setManuallyPaused(true);
      video.pause();
    }
  };

  return (
    <section
      id="technologies"
      className="petrolero-technology"
      aria-label="Технологии защиты двигателя"
    >
      <div className="petrolero-tech-inner">
        <div
          className="petrolero-tech-section-heading petrolero-tech-section-heading--engine"
        >
          <span className="petrolero-tech-heading-eyebrow">
            МАСЛО В РАБОТЕ
          </span>

          <div className="petrolero-tech-heading-copy">
            <h2>
              Внутри <em>двигателя</em>
            </h2>
          </div>
        </div>

        <div className="petrolero-tech-scene">
          <div
            ref={stageRef}
            className={`petrolero-tech-stage ${
              manuallyPaused ? "is-user-paused" : "is-playing"
            }`}
          >
            <video
              ref={videoRef}
              className="petrolero-tech-video"
              muted
              playsInline
              loop
              preload="metadata"
              disablePictureInPicture
              aria-label="Двигатель с движущимся золотистым маслом"
              onTimeUpdate={updateTimeline}
              onPlay={() => setPaused(false)}
              onPause={() => setPaused(true)}
              onError={() => {
                setVideoError(true);
                setPaused(true);
              }}
            />

            {videoError ? (
              <p className="petrolero-tech-error" role="status">
                Не удалось загрузить видео. Проверь файл
                public/home/video/heroOilmotor.webm.
              </p>
            ) : null}

            <button
              className="petrolero-tech-play"
              type="button"
              onClick={togglePlayback}
              aria-label={
                paused
                  ? "Воспроизвести видео двигателя"
                  : "Приостановить видео двигателя"
              }
              aria-pressed={!paused}
            >
              <svg
                className="petrolero-tech-play-outline"
                viewBox="0 0 56 56"
                aria-hidden="true"
              >
                <rect
                  x="1.5"
                  y="1.5"
                  width="53"
                  height="53"
                  pathLength="100"
                />
              </svg>

              {paused ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  width="22"
                  height="22"
                  aria-hidden="true"
                >
                  <path d="m8 4 12 8-12 8V4Z" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  width="22"
                  height="22"
                  aria-hidden="true"
                >
                  <rect
                    x="6"
                    y="4"
                    width="4"
                    height="16"
                  />
                  <rect
                    x="14"
                    y="4"
                    width="4"
                    height="16"
                  />
                </svg>
              )}
            </button>
          </div>
          <EngineAnnotations revealedCount={revealedCount} restoredCount={restoredCount} />
        </div>
      </div>
    </section>
  );
}
