"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Icon } from "./icon";

type Toast = { id: number; text: string; ok: boolean };
const Ctx = createContext<(text: string, ok?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);

/** Short notices after an action, such as "Removed." Read out by screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((text: string, ok = true) => setToast({ id: Date.now(), text, ok }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6">
        {toast && <p key={toast.id} className={`pointer-events-auto flex max-w-md items-center gap-2 px-4 py-3 font-bold shadow-lg ${toast.ok ? "bg-[#0d6b37] text-white" : "bg-[#a30f1d] text-white"}`}>
          <Icon name={toast.ok ? "ok" : "warn"} />{toast.text}</p>}
      </div>
    </Ctx.Provider>
  );
}
