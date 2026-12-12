const KEY = "patchsteroids.best";

export function loadBest(): number {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

export function saveBest(best: number): void {
  try {
    localStorage.setItem(KEY, String(best));
  } catch {
    // Private browsing can refuse storage; the best score then lasts for the session.
  }
}
