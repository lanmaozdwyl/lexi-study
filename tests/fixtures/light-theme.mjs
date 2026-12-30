// These flows click the theme switch to go from light to dark and back.
// Seed a fresh guest once. A per-page init script would mask persistence bugs
// by resetting the preference on every navigation or reload.
export function lightThemeState(origin) {
  return {
    cookies: [],
    origins: [{ origin, localStorage: [{ name: "lexi-theme-v1", value: "light" }] }],
  };
}
