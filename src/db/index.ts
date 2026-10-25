import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// 本機：file:./data/happy.db；上線：libsql://...turso.io + DATABASE_AUTH_TOKEN
const url = process.env.DATABASE_URL ?? "file:./data/happy.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

// 本機檔案模式：確保目錄存在（git / zip 不會帶空目錄，SQLite 不會自己建目錄）
if (url.startsWith("file:")) {
  try {
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  } catch {
    /* 唯讀環境（如 Vercel）會失敗，但那裡不會用 file: */
  }
}

// Next dev 的 HMR 會重新執行模組，用 globalThis 保住單一連線
const globalForDb = globalThis as unknown as { __hhClient?: Client };

export const client: Client = globalForDb.__hhClient ?? createClient({ url, authToken });
if (process.env.NODE_ENV !== "production") globalForDb.__hhClient = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
/** db 或交易內的 tx 都能用 */
export type Dbx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
