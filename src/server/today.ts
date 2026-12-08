export function serverTodayIso(): string {
  // Test seam: Playwright pins the date so replant/care flows are deterministic.
  // Production leaves this unset and uses the UTC clock.
  const fixed = process.env.FLEUR_TODAY
  if (fixed && /^\d{4}-\d{2}-\d{2}$/.test(fixed) && !Number.isNaN(Date.parse(fixed))) {
    return fixed
  }
  return new Date().toISOString().slice(0, 10)
}
