// 在 `npm run dev` 之前印出區網網址，讓現場手機知道要連哪裡（Next 自己只會印 0.0.0.0）
import { networkInterfaces } from "node:os";

const port = process.env.PORT ?? "3000";
const addrs = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal)
  .map((a) => a.address);

console.log("");
console.log("  這台電腦：  https://localhost:" + port);
for (const ip of addrs) console.log("  同一 Wi-Fi 手機：https://" + ip + ":" + port);
console.log("  （第一次開會有憑證警告，按「進階 → 仍要前往」即可）");
console.log("");
