export type Theme = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "theme";

export function resolveTheme(
  stored: string | null,
  prefersDark: boolean,
): "light" | "dark" {
  if (stored === "light" || stored === "dark") return stored;
  return prefersDark ? "dark" : "light";
}

export function nextTheme(current: "light" | "dark"): "light" | "dark" {
  return current === "dark" ? "light" : "dark";
}
