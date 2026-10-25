// 給 Next 以外的腳本（seed、drizzle-kit）載入環境變數；Next 本身會自動讀 .env.local
import { config } from "dotenv";

config({ path: [".env.local", ".env"] });
