"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { clamp, COMPACT_MOLECULAR_QUERY } from "./model";
import type { Particle, PointerPosition } from "./model";

// Normalized mobile composition follows the reference: a loose, asymmetric
// wave of bright foreground nodes surrounded by smaller satellite molecules.
const MOBILE_NODES = [
  [.08,.32,1.8], [.13,.12,1.1], [.21,.22,2.4], [.18,.47,1.6],
  [.08,.55,2.6], [.15,.78,3.8], [.27,.43,3.2], [.35,.27,2.5],
  [.39,.14,1.1], [.39,.49,3.2], [.49,.40,3.1], [.47,.65,1.7],
  [.58,.43,2.3], [.57,.76,1.5], [.66,.31,3.4], [.73,.22,2.5],
  [.76,.48,1.4], [.86,.13,1.3], [.88,.33,3.6], [.94,.54,1.2],
  [.87,.62,3.3], [.76,.73,2.2], [.71,.88,1.4], [.64,.83,1.1],
  [.35,.81,1.1], [.24,.66,1.2], [.05,.87,.9], [.96,.78,1.1],
  [.51,.16,1.0], [.05,.18,.9], [.95,.16,.9], [.83,.83,1.0],
  // Smaller satellite nodes fill the center without crowding the outer contour.
  [.43,.25,1.5], [.54,.28,2.1], [.61,.19,1.1], [.45,.53,1.8],
  [.55,.55,2.7], [.61,.66,1.6], [.37,.65,1.9], [.48,.77,1.3],
  [.29,.57,1.4], [.69,.49,2.0], [.52,.68,1.2], [.60,.36,1.4],
] as const;

const MOBILE_EDGES = [
  [0,1],[0,2],[0,4],[1,2],[2,3],[2,6],[2,7],[3,4],[3,6],[3,5],
  [4,5],[4,6],[5,6],[5,9],[5,25],[5,26],[6,7],[6,9],[7,8],[7,9],
  [7,10],[8,28],[9,10],[9,11],[9,24],[9,25],[10,11],[10,12],[10,14],
  [11,12],[11,13],[11,24],[12,14],[12,13],[13,14],[13,21],[13,23],
  [14,15],[14,16],[14,21],[15,16],[15,18],[15,17],[16,18],[16,20],
  [16,21],[17,18],[18,19],[18,20],[18,30],[19,20],[19,27],[20,21],
  [20,27],[20,31],[21,22],[21,23],[21,31],[22,23],[24,25],[28,14],
  [29,2],[30,17],[31,22],
  [7,32],[8,32],[28,32],[32,33],[32,10],
  [28,33],[33,34],[33,10],[33,43],[34,14],[34,15],
  [9,35],[10,35],[35,36],[35,38],[35,11],
  [10,36],[12,36],[36,37],[36,42],[36,43],
  [12,37],[13,37],[21,37],[37,42],[37,41],
  [9,38],[24,38],[38,39],[38,40],[11,38],
  [11,39],[13,39],[24,39],[39,42],
  [6,40],[25,40],[40,9],[40,24],
  [14,41],[16,41],[21,41],[12,41],
  [11,42],[13,42],[14,43],[12,43],
] as const;

export default function MolecularCanvas({
  active,
  pointerRef,
}: {
  active: boolean;
  pointerRef: RefObject<PointerPosition>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;

    if (!container || !canvas) return;

    const context = canvas.getContext("2d", {
      alpha: true,
    });

    if (!context) return;

    // Context type is non-null in nested canvas animation callbacks.
    const ctx: CanvasRenderingContext2D = context;

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];

    let frame = 0;
    let running = false;
    let previousTime = 0;

    const motionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const mobileQuery = window.matchMedia(
      "(max-width: 767px)"
    );

    const compactQuery = window.matchMedia(COMPACT_MOLECULAR_QUERY);

    const resize = () => {
      const rect = container.getBoundingClientRect();

      if (rect.width < 1 || rect.height < 1) return;

      const oldWidth = width;
      const oldHeight = height;

      width = rect.width;
      height = rect.height;

      const dpr = Math.min(
        window.devicePixelRatio || 1,
        2
      );

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (compactQuery.matches) {
        // The extra canvas space must not change the original node layout.
        // Measure the actual touch zone, not the enlarged drawing surface.
        const zoneRect = container.parentElement?.getBoundingClientRect();
        const fieldTop = zoneRect && zoneRect.height > 0
          ? zoneRect.top - rect.top
          : 120;
        const fieldHeight = zoneRect && zoneRect.height > 0
          ? zoneRect.height
          : Math.max(1, height - 240);

        particles = MOBILE_NODES.map(([x, y, radius], index) => ({
          x: x * width, y: fieldTop + y * fieldHeight,
          homeX: x * width, homeY: fieldTop + y * fieldHeight,
          vx: 0, vy: 0, radius, phase: index * 2.39996,
        }));
        draw(performance.now(), false);
        return;
      }

      const count = clamp(
        Math.round(
          (width * height) /
            (compactQuery.matches ? 2200 : mobileQuery.matches ? 6000 : 4050)
        ),
        compactQuery.matches ? 65 : mobileQuery.matches ? 110 : 185,
        compactQuery.matches ? 115 : mobileQuery.matches ? 175 : 420
      );

      if (
        particles.length &&
        Math.abs(count - particles.length) < 18 &&
        oldWidth &&
        oldHeight
      ) {
        const sx = width / oldWidth;
        const sy = height / oldHeight;

        for (const p of particles) {
          p.x *= sx;
          p.y *= sy;
          p.homeX *= sx;
          p.homeY *= sy;
        }
      } else {
        const margin = 24;

        particles = Array.from(
          { length: count },
          () => {
            const x =
              margin +
              Math.random() *
                Math.max(1, width - 2 * margin);

            const y =
              margin +
              Math.random() *
                Math.max(1, height - 2 * margin);

            return {
              x,
              y,
              homeX: x,
              homeY: y,
              vx: 0,
              vy: 0,
              radius: 0.9 + Math.random() * 1.7,
              phase: Math.random() * Math.PI * 2,
            };
          }
        );
      }

      draw(performance.now(), false);
    };

    const update = (time: number, step: number) => {
      const pointer = pointerRef.current;

      const radius = mobileQuery.matches ? 195 : 280;

      const distantRadius = mobileQuery.matches
        ? 300
        : 460;

      const border = 14;

      for (const p of particles) {
        const targetX =
          p.homeX +
          Math.sin(time * 0.00055 + p.phase) * 5;

        const targetY =
          p.homeY +
          Math.cos(time * 0.00046 + p.phase) * 5;

        p.vx += (targetX - p.x) * 0.022 * step;
        p.vy += (targetY - p.y) * 0.022 * step;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;

          const distance = Math.hypot(dx, dy) || 1;

          const nx = dx / distance;
          const ny = dy / distance;

          const near = clamp(
            1 - distance / radius,
            0,
            1
          );

          const far = clamp(
            1 - distance / distantRadius,
            0,
            1
          );

          const push =
            (near * near * 1.05 + far * 0.035) *
            step;

          p.vx += nx * push;
          p.vy += ny * push;

          p.vx -= ny * near * 0.16 * step;
          p.vy += nx * near * 0.16 * step;
        }

        const damping = Math.pow(0.885, step);

        p.vx = clamp(
          p.vx * damping,
          -4.8,
          4.8
        );

        p.vy = clamp(
          p.vy * damping,
          -4.8,
          4.8
        );

        p.x += p.vx * step;
        p.y += p.vy * step;

        if (
          p.x < border ||
          p.x > width - border
        ) {
          p.x = clamp(
            p.x,
            border,
            Math.max(border, width - border)
          );

          p.vx *= -0.3;
        }

        if (
          p.y < border ||
          p.y > height - border
        ) {
          p.y = clamp(
            p.y,
            border,
            Math.max(border, height - border)
          );

          p.vy *= -0.3;
        }
      }
    };

    function drawMobile(time: number, move: boolean) {
      const pointer = pointerRef.current;
      const reduced = motionQuery.matches;
      const t = reduced ? 0 : time;
      const influenceRadius = Math.min(115, width * .27);
      const pulse = .68 + .32 * Math.sin(t * .008);
      const influences = particles.map((p) => {
        if (move) {
          const dx = p.homeX - pointer.x;
          const dy = p.homeY - pointer.y;
          const distance = Math.hypot(dx, dy) || 1;
          const force = pointer.active ? Math.max(0, 1 - distance / influenceRadius) : 0;
          p.x += (p.homeX + Math.sin(t * .001 + p.phase) * 2.5 + dx / distance * force * 9 - p.x) * .14;
          p.y += (p.homeY + Math.cos(t * .0008 + p.phase) * 3 + dy / distance * force * 9 - p.y) * .14;
        }
        return pointer.active ? Math.max(0, 1 - Math.hypot(p.x - pointer.x, p.y - pointer.y) / influenceRadius) : 0;
      });

      if (pointer.active) {
        const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, influenceRadius);
        glow.addColorStop(0, "rgba(255,191,74,.23)");
        glow.addColorStop(1, "rgba(255,191,74,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(pointer.x-influenceRadius, pointer.y-influenceRadius, influenceRadius*2, influenceRadius*2);
      }

      for (const [a,b] of MOBILE_EDGES) {
        const p = particles[a], q = particles[b];
        if (!p || !q) continue;
        const lit = Math.max(influences[a], influences[b]);
        const strength = lit * pulse;
        ctx.shadowColor = "#ffc45e";
        ctx.shadowBlur = strength * 12;
        ctx.strokeStyle = `rgba(255,198,103,${.16 + strength * .78})`;
        ctx.lineWidth = .65 + strength * 1.65;
        ctx.beginPath();
        ctx.moveTo(p.x,p.y);
        ctx.lineTo(q.x,q.y);
        ctx.stroke();
        if (lit > .15) {
          const progress = (t / 950 + a * .137) % 1;
          const x = p.x + (q.x-p.x)*progress;
          const y = p.y + (q.y-p.y)*progress;
          ctx.fillStyle = `rgba(255,239,185,${lit * .95})`;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(x,y,1.2 + lit * 1.4,0,Math.PI*2);
          ctx.fill();
        }
      }

      for (let i=0; i<particles.length; i++) {
        const p = particles[i];
        const lit = influences[i];
        const ambient = .8 + .2 * Math.sin(t * .002 + p.phase);
        ctx.shadowColor = "#ffb84e";
        ctx.shadowBlur = 5 + p.radius * 1.8 + lit * (10 + 12*pulse);
        ctx.fillStyle = lit > .25 ? "#fff3c9" : p.radius > 2.4 ? "#ffdfa0" : "#b98b49";
        ctx.globalAlpha = Math.min(1, ambient + lit);
        ctx.beginPath();
        ctx.arc(p.x,p.y,p.radius*(1+lit*.6*pulse),0,Math.PI*2);
        ctx.fill();
        if (lit > .55) {
          ctx.strokeStyle = `rgba(255,208,117,${lit*.55*pulse})`;
          ctx.lineWidth = .8;
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(p.x,p.y,p.radius+5+8*(1-pulse),0,Math.PI*2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    function draw(time: number, move: boolean) {
      if (!width || !height) return;

      const step = previousTime
        ? clamp(
            (time - previousTime) / 16.67,
            0.3,
            1.8
          )
        : 1;

      previousTime = time;

      ctx.clearRect(0, 0, width, height);

      if (compactQuery.matches) {
        drawMobile(time, move);
        return;
      }

      if (move) {
        update(time, step);
      }

      const pointer = pointerRef.current;

      if (pointer.active) {
        const gradient = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          230
        );

        gradient.addColorStop(
          0,
          "rgba(255,198,91,0.14)"
        );

        gradient.addColorStop(
          0.5,
          "rgba(222,143,43,0.05)"
        );

        gradient.addColorStop(
          1,
          "rgba(0,0,0,0)"
        );

        ctx.fillStyle = gradient;

        ctx.fillRect(
          pointer.x - 230,
          pointer.y - 230,
          460,
          460
        );
      }

      const connectionRadius = compactQuery.matches ? 72 : mobileQuery.matches
        ? 98
        : 112;

      const squaredRadius =
        connectionRadius * connectionRadius;

      const grid = new Map<string, number[]>();

      const cellOf = (value: number) =>
        Math.floor(value / connectionRadius);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        const key = `${cellOf(p.x)}:${cellOf(p.y)}`;
        const bucket = grid.get(key);

        if (bucket) {
          bucket.push(i);
        } else {
          grid.set(key, [i]);
        }
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        const cx = cellOf(p.x);
        const cy = cellOf(p.y);

        for (let gx = -1; gx <= 1; gx++) {
          for (let gy = -1; gy <= 1; gy++) {
            const others = grid.get(
              `${cx + gx}:${cy + gy}`
            );

            if (!others) continue;

            for (const j of others) {
              if (j <= i) continue;

              const q = particles[j];

              const dx = p.x - q.x;
              const dy = p.y - q.y;

              const distanceSquared =
                dx * dx + dy * dy;

              if (distanceSquared > squaredRadius) {
                continue;
              }

              const distance = Math.sqrt(
                distanceSquared
              );

              let alpha =
                (1 -
                  distance / connectionRadius) *
                0.33;

              let lineWidth = 0.75;

              if (pointer.active) {
                const proximity = Math.min(
                  Math.hypot(
                    p.x - pointer.x,
                    p.y - pointer.y
                  ),
                  Math.hypot(
                    q.x - pointer.x,
                    q.y - pointer.y
                  )
                );

                const influence = clamp(
                  1 - proximity / 340,
                  0,
                  1
                );

                alpha *= 1 + influence * 1.8;
                lineWidth += influence * 0.55;
              }

              ctx.strokeStyle =
                `rgba(241,187,80,${Math.min(
                  alpha,
                  0.85
                )})`;

              ctx.lineWidth = lineWidth;

              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.stroke();
            }
          }
        }
      }

      for (const p of particles) {
        const distance = pointer.active
          ? Math.hypot(
              p.x - pointer.x,
              p.y - pointer.y
            )
          : Infinity;

        const influence = clamp(
          1 - distance / 330,
          0,
          1
        );

        ctx.shadowColor = "#ffc158";
        ctx.shadowBlur = 5 + influence * 16;

        ctx.fillStyle =
          influence > 0.4
            ? "#ffe8ab"
            : "#d9a558";

        ctx.beginPath();

        ctx.arc(
          p.x,
          p.y,
          p.radius * (1 + influence * 0.7),
          0,
          Math.PI * 2
        );

        ctx.fill();
      }

      ctx.shadowBlur = 0;
    }

    const tick = (time: number) => {
      if (!running) return;

      draw(time, true);
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const start = () => {
      if (
        running ||
        !active ||
        document.hidden ||
        motionQuery.matches
      ) {
        return;
      }

      running = true;
      previousTime = 0;

      frame = requestAnimationFrame(tick);
    };

    const syncMotion = () => {
      if (
        document.hidden ||
        motionQuery.matches
      ) {
        stop();
        draw(performance.now(), false);
      } else {
        start();
      }
    };

    const resizeObserver = new ResizeObserver(
      resize
    );

    resizeObserver.observe(container);
    const section = container.closest(".petrolero-molecular-section");
    const heading = section?.querySelector(".petrolero-molecular-heading");
    if (heading) resizeObserver.observe(heading);

    compactQuery.addEventListener("change", resize);
    resize();
    start();

    document.addEventListener(
      "visibilitychange",
      syncMotion
    );

    motionQuery.addEventListener(
      "change",
      syncMotion
    );

    return () => {
      stop();
      resizeObserver.disconnect();
      compactQuery.removeEventListener("change", resize);

      document.removeEventListener(
        "visibilitychange",
        syncMotion
      );

      motionQuery.removeEventListener(
        "change",
        syncMotion
      );
    };
  }, [active, pointerRef]);

  return (
    <div
      ref={containerRef}
      className="petrolero-molecular-canvas-wrap"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="petrolero-molecular-canvas"
      />
    </div>
  );
}

