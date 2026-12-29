import { pagesWorker } from "./pages-worker.ts";

// Keep the account API and its database client out of the guest bundle entirely.
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000",
};

export default pagesWorker(request => {
  const path = new URL(request.url).pathname;
  if (request.method === "GET" && path === "/api/account") {
    return Response.json({ account: null, publicConfig: { guestOnly: true, inviteRequired: true, aiHidden: true } }, { headers });
  }
  if (request.method === "GET" && path === "/api/health") {
    return Response.json({ status: "ok", mode: "guest", database: "disabled" }, { headers });
  }
  return Response.json({ error: "访客版仅在当前浏览器保存学习记录。", code: "GUEST_ONLY" }, { headers, status: 403 });
});
