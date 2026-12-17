export const routes = {
  version: 1,
  include: [
    "/api/*",
    "/words/custom-*",
    "/study/custom-*",
    "/wordbooks/custom-*",
    "/words/dict-*",
    "/study/dict-*",
    "/wordbooks/official-*",
    "/words/listen/*",
    "/offline.html",
  ],
  exclude: [],
};

export function localItem(path) {
  return /^\/(?:words\/listen\/[a-zA-Z0-9_-]{1,96}|(?:words|study)\/(?:custom-[a-f0-9]{64}-w\d+|dict-[a-z0-9][a-z0-9_-]{0,79})|wordbooks\/(?:custom-[a-f0-9]{64}(?:\/edit)?|official-(?:zk|gk|cet4|cet6|ky|ielts|toefl|gre)))$/.test(path);
}

// Next requests both the HTML and static route data when navigating in-app.
// Only allow the exported metadata of this shell, never arbitrary asset paths.
export function shellAsset(path) {
  if (path === "/offline.html") return "/offline-shell";
  const suffix = path.match(/(?:\.txt|\/__next\.[A-Za-z0-9_!.\-$]+\.txt)$/)?.[0] ?? "";
  return localItem(path.slice(0, path.length - suffix.length)) ? "/cloud-item" + suffix : null;
}
