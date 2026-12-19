"use client";

import { Sparkles, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n/context";

export type WhatsNewItem = { icon: typeof Sparkles; title: string; body: string };

export default function WhatsNew({ open, items, onClose }: {
  open: boolean;
  items: WhatsNewItem[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label={t("whatsNew.badge")} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="whatsnew-panel" ref={panelRef} tabIndex={-1}>
        <button className="confirm-x" aria-label={t("common.close")} onClick={onClose}><X size={18} /></button>
        <span className="whatsnew-badge"><Sparkles size={13} /> {t("whatsNew.badge")}</span>
        <h3>{t("whatsNew.title")}</h3>
        <p className="whatsnew-sub">{t("whatsNew.sub")}</p>
        <ul className="whatsnew-list">
          {items.map((it, index) => {
            const Icon = it.icon;
            return (
              <li key={`${it.title}-${index}`}>
                <span className="whatsnew-ic"><Icon size={18} /></span>
                <span className="whatsnew-text"><strong>{it.title}</strong><small>{it.body}</small></span>
              </li>
            );
          })}
        </ul>
        <div className="confirm-actions">
          <button className="confirm-ok" onClick={onClose} autoFocus>{t("whatsNew.gotIt")}</button>
        </div>
      </div>
    </div>
  );
}
