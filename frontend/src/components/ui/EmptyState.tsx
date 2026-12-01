interface EmptyStateProps {
  title: string;
  description: string;
}

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/50 px-6 py-10 text-center">
      <p className="text-sm font-medium text-stone-900">{title}</p>
      <p className="mt-1 text-sm text-stone-500">{description}</p>
    </div>
  );
}
