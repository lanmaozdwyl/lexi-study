import { connection } from "next/server";
import { getDatabase, readServerProgress } from "@/lib/server/database";
import { failure, requireAccount } from "@/lib/server/http";

export async function GET() {
  // Keep synchronous SQLite access and the timestamp out of prerendering.
  await connection();
  try {
    const account = await requireAccount();
    const { progress, revision } = readServerProgress(getDatabase(), account);
    const exportedAt = new Date().toISOString();
    const payload = {
      schemaVersion: 1,
      exportedAt,
      account: { id: account.id, username: account.username, displayName: account.displayName },
      revision,
      progress,
    };
    const filename = `lexi-study-export-${exportedAt.replace(/[:.]/g, "-")}.json`;
    return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
