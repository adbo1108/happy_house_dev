import { AdminNav } from "@/components/AdminNav";
import { PageHeader } from "@/components/PageHeader";
import { requireRole } from "@/lib/auth";

/** 管理後台：僅管理者；所有變更都會寫入操作紀錄 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole("admin");
  return (
    <>
      <PageHeader title="管理" description="任務、賽事類型、獎勵目錄、使用者、賽季；所有變更留有操作紀錄" />
      <AdminNav />
      {children}
    </>
  );
}
