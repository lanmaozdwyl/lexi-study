import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await derive(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored?: string) {
  const [, salt, hex] = stored?.split(":") ?? [];
  const candidate = await derive(password, salt || "missing-account-constant-salt", 64) as Buffer;
  if (!hex || !/^[a-f0-9]{128}$/.test(hex)) return false;
  return timingSafeEqual(candidate, Buffer.from(hex, "hex"));
}
