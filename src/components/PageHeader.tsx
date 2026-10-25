export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3 lg:mb-6">
      <div>
        <h1 className="text-xl font-bold lg:text-2xl">{title}</h1>
        {description && <p className="text-muted mt-0.5 text-sm">{description}</p>}
      </div>
      {action}
    </div>
  );
}
