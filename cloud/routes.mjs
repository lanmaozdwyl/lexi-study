export const routes = { version: 1, include: ["/api/*", "/words/custom-*", "/study/custom-*", "/wordbooks/custom-*", "/words/listen/*", "/offline.html"], exclude: [] };

export function localItem(path) {
  return /^\/(?:words\/listen\/[a-zA-Z0-9_-]{1,96}|(?:words|study)\/custom-[a-f0-9]{64}-w\d+|wordbooks\/custom-[a-f0-9]{64}(?:\/edit)?)$/.test(path);
}
