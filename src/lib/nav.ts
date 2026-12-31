/**
 * Checks whether React Router / browser history has a previous in-app entry to pop back to
 * when using the browser's native Back button or closing URL-driven overlays.
 */
export function canNavigateBack(): boolean {
  if (typeof window === "undefined") return false;
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  if (typeof idx === "number") return idx > 0;
  return window.history.length > 1;
}
