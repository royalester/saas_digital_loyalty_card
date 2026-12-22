import type { CSSProperties, ReactNode } from "react";
import { readableAccent } from "@/lib/color";
import { getTheme } from "@/themes/registry";

/**
 * `as="div"` when the page already has its own main area, such as the dashboard preview.
 * `top` and `below` sit outside the design, for the app's own bar and lists; the card then keeps its natural height.
 */
export function Themed({ themeId, accent, as: Tag = "main", top, below, children }: { themeId: string; accent?: string; as?: "main" | "div"; top?: ReactNode; below?: ReactNode; children: ReactNode }) {
  const t = getTheme(themeId);
  return (
    <Tag className={`theme ${t.className}${top || below ? " framed" : ""}`} style={{ "--ac": readableAccent(accent, t.defaultAccent) } as CSSProperties}>
      {top}
      <div className="scr">{children}</div>
      {below}
    </Tag>
  );
}
