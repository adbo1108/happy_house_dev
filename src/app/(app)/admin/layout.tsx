import { requireRole } from "@/lib/auth";

/** 管理後台：僅管理者 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole("admin");
  return <>{children}</>;
}
