/** 里程碑尚未實作的頁面佔位 */
export function Placeholder({ title, milestone, note }: { title: string; milestone: string; note?: string }) {
  return (
    <section className="surface p-6">
      <h1 className="text-lg font-bold">{title}</h1>
      <p className="text-muted mt-2 text-sm">
        此功能於 <span className="font-semibold">{milestone}</span> 實作。
        {note && <span className="mt-1 block">{note}</span>}
      </p>
    </section>
  );
}
