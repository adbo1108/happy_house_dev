import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// 本機：file:./data/happy.db；上線：libsql://...turso.io + DATABASE_AUTH_TOKEN
const url = process.env.DATABASE_URL ?? "file:./data/happy.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

// Next dev 的 HMR 會重新執行模組，用 globalThis 保住單一連線
const globalForDb = globalThis as unknown as { __hhClient?: Client };

export const client: Client = globalForDb.__hhClient ?? createClient({ url, authToken });
if (process.env.NODE_ENV !== "production") globalForDb.__hhClient = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
export { schema };
