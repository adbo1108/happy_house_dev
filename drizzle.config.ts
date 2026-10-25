import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: [".env.local", ".env"] });

const url = process.env.DATABASE_URL ?? "file:./data/happy.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

// 本機是 SQLite 檔案，上線是 Turso；同一份 schema，只差連線資訊
export default defineConfig({
  dialect: authToken ? "turso" : "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: authToken ? { url, authToken } : { url },
  strict: true,
  verbose: true,
});
