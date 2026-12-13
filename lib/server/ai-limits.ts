import { AiError } from "./ai-config.ts";

type Counter = { hour: number; hourly: number; day: number; daily: number; busy: boolean };
// Single-process budget for the current SQLite deployment. No schema or progress writes.
export class AiRequestLimiter {
  private accounts = new Map<string, Counter>();
  private day = -1;
  private daily = 0;
  private inFlight = 0;
  acquire(accountId: string, now = Date.now()) {
    const hour = Math.floor(now / 3_600_000);
    const day = Math.floor(now / 86_400_000);
    if (this.day !== day) { this.day = day; this.daily = 0; }
    for (const [id, value] of this.accounts) if (value.day !== day && !value.busy) this.accounts.delete(id);
    const counter = this.accounts.get(accountId) ?? { hour, hourly: 0, day, daily: 0, busy: false };
    if (counter.hour !== hour) { counter.hour = hour; counter.hourly = 0; }
    if (counter.day !== day) { counter.day = day; counter.daily = 0; }
    if (counter.busy) throw new AiError(429, "AI_BUSY", "上一份点评仍在处理中，请稍后再试。", 5);
    const retryAfter = counter.daily >= 40 || this.daily >= 200 ? Math.ceil(((day + 1) * 86_400_000 - now) / 1000) : Math.ceil(((hour + 1) * 3_600_000 - now) / 1000);
    if (counter.hourly >= 12 || counter.daily >= 40 || this.daily >= 200) throw new AiError(429, "AI_RATE_LIMITED", "AI 点评次数已达本时段上限，请稍后再试。", retryAfter);
    if (this.inFlight >= 4) throw new AiError(429, "AI_BUSY", "AI 服务正忙，请稍后再试。", 5);
    counter.hourly++; counter.daily++; counter.busy = true;
    this.accounts.set(accountId, counter);
    this.daily++; this.inFlight++;
    let released = false;
    return () => { if (!released) { released = true; counter.busy = false; this.inFlight--; } };
  }
}
export const aiRequestLimiter = new AiRequestLimiter();
