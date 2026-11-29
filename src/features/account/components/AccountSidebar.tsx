"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode, MouseEvent } from "react";

type AccountSidebarProps = {
  currentTitle: string;
  children: ReactNode;
};

export default function AccountSidebar({ currentTitle, children }: AccountSidebarProps) {
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 850px)");
    const closeOnDesktop = () => {
      if (!mobile.matches && drawerRef.current?.open) drawerRef.current.close();
    };
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, []);

  const openDrawer = () => {
    const drawer = drawerRef.current;
    if (!drawer || drawer.open) return;
    drawer.showModal();
    setOpen(true);
  };

  const closeDrawer = () => drawerRef.current?.close();

  const handleDrawerClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target instanceof Element) {
      const link = event.target.closest("a[href]");
      if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        closeDrawer();
        return;
      }
    }
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) closeDrawer();
  };

  return (
    <>
      <aside className="pa-sidebar pa-sidebar--desktop">{children}</aside>
      <button type="button" className="pa-mobile-nav-toggle" aria-haspopup="dialog"
        aria-expanded={open} aria-controls="pa-mobile-account-menu" onClick={openDrawer}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
        <span className="pa-mobile-nav-toggle__copy">
          <small>РАЗДЕЛЫ КАБИНЕТА</small>
          <strong>{currentTitle}</strong>
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      <dialog ref={drawerRef} id="pa-mobile-account-menu" className="pa-sidebar pa-mobile-drawer"
        aria-label="Разделы личного кабинета" onClose={() => setOpen(false)} onClick={handleDrawerClick}>
        <div className="pa-mobile-drawer__top">
          <span>Личный кабинет</span>
          <button type="button" className="pa-mobile-drawer__close" aria-label="Закрыть меню" onClick={closeDrawer}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
