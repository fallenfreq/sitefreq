import type { DrizzleD1Database } from 'drizzle-orm/d1'

/** A drizzle database in memory with the platform's migrations applied (d1Memory.mjs). */
export function memoryDatabase(): Promise<DrizzleD1Database>
