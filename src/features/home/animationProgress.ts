// Tab-scoped animation progress, with an in-memory fallback when storage is disabled.
const progress = new Map<string, number>();
const prefix = "petrolero:home-animation:v1:";

export function readAnimationProgress(key: string): number {
  try {
    const stored = window.sessionStorage.getItem(prefix + key);
    if (stored !== null) {
      const value = Number(stored);
      if (Number.isFinite(value)) return Math.max(0, value);
    }
  } catch {
    // Storage may be unavailable in private or restricted browser contexts.
  }
  return progress.get(key) ?? 0;
}

export function saveAnimationProgress(key: string, value: number): void {
  progress.set(key, value);
  try {
    window.sessionStorage.setItem(prefix + key, String(value));
  } catch {
    // Client navigation still preserves the in-memory state.
  }
}

export const PAGE_SCROLL_TO_BOTTOM = "petrolero:page-scroll-to-bottom";
