"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

const stack: HTMLElement[] = [];
const inertElements = new Map<HTMLElement, boolean>();
function isolateTopDialog() {
  for (const [element, previous] of inertElements) element.toggleAttribute("inert", previous);
  inertElements.clear();
  let branch = stack.at(-1);
  while (branch?.parentElement) {
    for (const sibling of branch.parentElement.children) {
      if (!(sibling instanceof HTMLElement) || sibling === branch) continue;
      inertElements.set(sibling, sibling.inert);
      sibling.setAttribute("inert", "");
    }
    if (branch.parentElement === document.body) break;
    branch = branch.parentElement;
  }
}
let previousOverflow = "";
const focusable = 'a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]';

/** Shared modal behavior without changing the existing layout or CSS classes. */
export default function useDialog(ref: RefObject<HTMLElement | null>, onClose: () => void, enabled = true) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const dialog = ref.current;
    if (!enabled || !dialog) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!stack.length) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    stack.push(dialog);
    isolateTopDialog();
    const originalTabIndex = dialog.getAttribute("tabindex");
    dialog.tabIndex = -1;
    const candidates = () => [...dialog.querySelectorAll<HTMLElement>(focusable)]
      .filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]") && el.getClientRects().length > 0);
    const focusInside = () => (candidates()[0] ?? dialog).focus({ preventScroll: true });
    focusInside();
    const isTop = () => stack.at(-1) === dialog;
    const onKey = (event: KeyboardEvent) => {
      if (!isTop()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === "Tab") {
        const elements = candidates();
        const first = elements[0];
        const last = elements.at(-1);
        if (!first || (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) ||
            (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last ?? dialog : first ?? dialog).focus();
        }
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (isTop() && event.target instanceof Node && !dialog.contains(event.target)) focusInside();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus);
      const index = stack.lastIndexOf(dialog);
      if (index >= 0) stack.splice(index, 1);
      isolateTopDialog();
      if (!stack.length) document.body.style.overflow = previousOverflow;
      if (originalTabIndex === null) dialog.removeAttribute("tabindex");
      else dialog.setAttribute("tabindex", originalTabIndex);
      if (previousFocus?.isConnected && !previousFocus.closest("[inert]")) previousFocus.focus({ preventScroll: true });
    };
  }, [enabled, ref]);
}
