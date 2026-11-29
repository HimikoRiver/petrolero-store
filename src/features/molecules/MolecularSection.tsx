"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, TouchEvent as ReactTouchEvent } from "react";
import MolecularCanvas from "./MolecularCanvas";
import { bottles } from "./model";
import type { PointerPosition } from "./model";
import "./MolecularSection.css";

const LARGE_TABLET_QUERY = "(min-width: 901px) and (max-width: 1100px), (min-width: 1101px) and (max-width: 1400px) and (pointer: coarse)";

export default function MolecularSection() {
  const sectionRef = useRef<HTMLElement>(null);

  const pointerRef = useRef<PointerPosition>({
    x: -1000,
    y: -1000,
    active: false,
  });

  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [activeBottle, setActiveBottle] = useState(bottles.length - 1);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const moveBottle = (direction: number) => {
    setActiveBottle((current) => (current + direction + bottles.length) % bottles.length);
  };

  const clearPointer = () => {
    pointerRef.current.active = false;
  };

  useEffect(() => {
    const section = sectionRef.current;

    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLElement>
  ) => {
    const mobile = window.matchMedia("(max-width: 900px)").matches;
    if (event.pointerType === "touch") {
      if (!mobile || !(event.target instanceof Element) ||
          !event.target.closest(".petrolero-molecular-touch-zone")) return;
    }
    const canvas = sectionRef.current?.querySelector(".petrolero-molecular-canvas-wrap");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (mobile) {
      const zone = sectionRef.current?.querySelector(".petrolero-molecular-touch-zone");
      const zoneRect = zone?.getBoundingClientRect();
      if (!zoneRect || event.clientY < zoneRect.top || event.clientY > zoneRect.bottom) {
        clearPointer();
        return;
      }
    }

    pointerRef.current.x =
      event.clientX - rect.left;

    pointerRef.current.y =
      event.clientY - rect.top;

    pointerRef.current.active = true;
  };

  // Large tablets keep the desktop network, but receive touch positions
  // independently of pointer cancellation during ordinary page scrolling.
  const handleTabletTouch = (event: ReactTouchEvent<HTMLElement>) => {
    if (!window.matchMedia(LARGE_TABLET_QUERY).matches) return;
    if (event.touches.length !== 1) {
      clearPointer();
      return;
    }
    const canvas = sectionRef.current?.querySelector(".petrolero-molecular-canvas-wrap");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches[0];
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
      clearPointer();
      return;
    }
    pointerRef.current.x = x;
    pointerRef.current.y = y;
    pointerRef.current.active = true;
  };

  return (
    <section
      ref={sectionRef}
      className="petrolero-molecular-section relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#050505] text-white"
      aria-label="Технологии Petrolero"
      onPointerMoveCapture={handlePointerMove}
      onPointerDownCapture={handlePointerMove}
      onPointerLeave={clearPointer}
      onPointerUp={clearPointer}
      onPointerCancel={clearPointer}
      onTouchStartCapture={handleTabletTouch}
      onTouchMoveCapture={handleTabletTouch}
      onTouchEndCapture={clearPointer}
      onTouchCancelCapture={clearPointer}
    >
      <div
        className="petrolero-molecular-overlay"
        aria-hidden="true"
      />

      <div className="petrolero-molecular-field">
      {/* Центрированный заголовок и описание */}

      <div className="petrolero-molecular-heading relative z-40 mx-auto flex w-full max-w-[1600px] flex-col items-center px-5 pt-16 text-center sm:px-10 sm:pt-20 lg:px-16 lg:pt-24">
        <p className="mb-5 text-[10px] font-semibold uppercase tracking-[0.32em] text-[#d5b179] sm:text-xs">
          ТЕХНОЛОГИИ PETROLERO
        </p>

        <h2 className="mx-auto max-w-[1100px] text-center text-[clamp(2rem,4.5vw,5.1rem)] font-black uppercase leading-[1.04] tracking-[-0.055em] text-white">
          МОЛЕКУЛЫ ЗАЩИТЫ
          <br />
          <span className="text-[#d5b179]">
            В ДВИЖЕНИИ
          </span>
        </h2>

        <div
          className="petrolero-molecular-description mx-auto mt-7 w-full text-center sm:mt-9"
        >
          <p>
            Присадки Petrolero — это сбалансированные комплексы компонентов, разработанные для дополнительной защиты двигателя.
            <span className="petrolero-molecular-extra-copy" id="petrolero-molecular-extra-copy" data-expanded={expanded}><span><span>{" "}В основе их формул — технологии DuoZinc и REACORE, современные противоизносные, моющие и антифрикционные компоненты. Они помогают снижать трение, поддерживать прочность масляной плёнки и чистоту деталей двигателя. Каждый состав разработан для определённых условий эксплуатации и вязкости моторного масла — от повседневных поездок до высоких нагрузок спортивных двигателей.</span></span></span>
          </p>
          <button type="button" className="petrolero-molecular-read-more" aria-expanded={expanded} aria-controls="petrolero-molecular-extra-copy" onClick={() => setExpanded((current) => !current)}>
            {expanded ? "Свернуть" : "Читать дальше"}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </div>
      </div>

        <div className="petrolero-molecular-touch-zone" aria-hidden="true">
          <MolecularCanvas active={visible} pointerRef={pointerRef} />
        </div>
      </div>

      <div className="petrolero-molecular-visual">

      {/* Плавающие бутылочки */}

      <div className="petrolero-bottles-stage relative z-30 mx-auto mt-auto w-full max-w-[1500px] px-3 pb-9 pt-12 sm:px-8 lg:px-12">
        <div
          className="petrolero-bottles-glow"
          aria-hidden="true"
        />

        <div className="petrolero-bottles-row">
          {bottles.map((bottle) => (
            <div
              key={bottle.alt}
              className={`petrolero-bottle petrolero-bottle--${bottle.variant} petrolero-bottle-float-${bottle.float}`}
            >
              <img
                src={bottle.src}
                alt={bottle.alt}
                className="block h-full w-full object-contain"
                draggable={false}
              />
            </div>
          ))}
        </div>
      </div>

        <div className="petrolero-molecular-mobile-slider" role="region" aria-label="Присадки Petrolero" aria-roledescription="карусель"
          onTouchStart={(event) => {
            swipeStart.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
          }}
          onTouchEnd={(event) => {
            const start = swipeStart.current;
            swipeStart.current = null;
            if (!start || !event.changedTouches.length) return;
            const dx = event.changedTouches[0].clientX - start.x;
            const dy = event.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy) * 1.3) moveBottle(dx < 0 ? 1 : -1);
          }}
          onTouchCancel={() => { swipeStart.current = null; }}
        >
          <div className="petrolero-molecular-slider-scene">
            <div className="petrolero-molecular-slider-halo" aria-hidden="true" />
            {bottles.map((bottle, index) => {
              const offset = (index - activeBottle + bottles.length + 2) % bottles.length - 2;
              return (
                <div key={bottle.alt} className="petrolero-molecular-slide" data-variant={bottle.variant} data-offset={offset} aria-hidden={offset !== 0}>
                  <img src={bottle.src} alt={bottle.alt} draggable={false} />
                </div>
              );
            })}
          </div>
          <p className="petrolero-molecular-slider-name" aria-live="polite">{bottles[activeBottle].alt.replace("Petrolero ", "")}</p>
          <div className="petrolero-molecular-slider-controls">
            <button type="button" aria-label="Предыдущая присадка" onClick={() => moveBottle(-1)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <div className="petrolero-molecular-slider-dots">
              {bottles.map((bottle, index) => (
                <button type="button" key={bottle.alt} aria-label={bottle.alt} aria-current={index === activeBottle ? "true" : undefined} onClick={() => setActiveBottle(index)} />
              ))}
            </div>
            <button type="button" aria-label="Следующая присадка" onClick={() => moveBottle(1)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>

      </div>
    </section>
  );
}
