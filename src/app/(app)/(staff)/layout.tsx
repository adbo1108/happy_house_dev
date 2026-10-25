import { requireRole } from "@/lib/auth";

/** 櫃台 / 賽事 / 審核：店員以上 */
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requireRole("staff");
  return <>{children}</>;
}
