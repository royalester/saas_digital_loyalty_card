import type { CSSProperties, ReactNode } from "react";
import { readableAccent } from "@/lib/color";
import { getTheme } from "@/themes/registry";

/** `as="div"` when the page already has its own main area, such as the dashboard preview. */
export function Themed({ themeId, accent, as: Tag = "main", children }: { themeId: string; accent?: string; as?: "main" | "div"; children: ReactNode }) {
  const t = getTheme(themeId);
  return (
    <Tag className={`theme ${t.className}`} style={{ "--ac": readableAccent(accent, t.defaultAccent) } as CSSProperties}>
      <div className="scr">{children}</div>
    </Tag>
  );
}
