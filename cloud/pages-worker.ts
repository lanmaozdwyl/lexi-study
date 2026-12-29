import { shellAsset } from "./routes.mjs";

type Assets = { fetch(request: Request): Promise<Response> };

export function pagesWorker<Bindings>(api: (request: Request, env: Bindings) => Response | Promise<Response>) {
  return {
    async fetch(request: Request, env: Bindings & { ASSETS: Assets }) {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/")) return api(request, env);
      const asset = shellAsset(url.pathname);
      if (!asset) return env.ASSETS.fetch(request);
      return env.ASSETS.fetch(new Request(new URL(asset, url), request));
    },
  };
}
