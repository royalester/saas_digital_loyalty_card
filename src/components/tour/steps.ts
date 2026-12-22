export type Role = "customer" | "staff" | "owner" | "admin";
/** Where each tour stop points, in order. A stop lists fallbacks: the first one visible on this screen is used, and a stop with none visible is shown in the middle. */
export const stops: Record<Role, string[][]> = {
  customer: [[".theme .scr"], ["qr"], ["rewards"], ["visits"], ["back"], ["help"]],
  staff: [["scan"], ["search"], ["today"], ["join-qr"], ["switch"], ["help"]],
  owner: [["stats"], ["quick"], ["search"], ["nav-customers"], ["nav-rewards"], ["nav-design", "nav-more"], ["nav-team", "nav-more"], ["nav-billing", "nav-more"], ["help"]],
  admin: [["attention"], ["search"], ["nav-shops"], ["nav-payments"], ["nav-log", "nav-more"], ["nav-settings", "nav-more"], ["help"]],
};
export const tourKey = (role: Role) => `konek-tour-${role}`;
export const startTour = (role: Role) => dispatchEvent(new CustomEvent("konek:tour", { detail: role }));
