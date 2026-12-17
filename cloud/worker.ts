import { api, type Secrets } from "./api.ts";
import { localItem } from "./routes.mjs";
type Assets = { fetch(request: Request): Promise<Response> };

const worker = {
  async fetch(request: Request, env: Secrets & { ASSETS: Assets }) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return api(request, env);
    }
    const asset = url.pathname === "/offline.html" ? "/offline-shell" : localItem(url.pathname) ? "/cloud-item" : null;
    if (!asset) return env.ASSETS.fetch(request);
    return env.ASSETS.fetch(new Request(new URL(asset, url), request));
  },
};

export default worker;
