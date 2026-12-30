import { connection } from "next/server";
import { getDatabase } from "@/lib/server/database";
import { json } from "@/lib/server/http";

export async function GET() {
  // Ensure cacheComponents defers health evaluation to each live request.
  await connection();
  try {
    const ok = getDatabase().prepare("SELECT 1").pluck().get();
    if (ok !== 1) throw new Error("Unexpected database check result");
    return json({
      status: "ok",
      database: "ok",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return json({
      status: "error",
      database: "unavailable",
      timestamp: new Date().toISOString(),
    }, 503);
  }
}
