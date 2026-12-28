/** Extra words for a log line: the masked number looked up and the reason given. */
export const why = (d: unknown, notFound: string) => {
  const x = d as { reason?: string; note?: string; phone?: string; found?: boolean; plan?: string; feature?: string };
  return [x.plan ?? x.feature, x.phone && `${x.phone}${x.found === false ? ` ${notFound}` : ""}`, x.reason ?? x.note].filter(Boolean).join(": ");
};
