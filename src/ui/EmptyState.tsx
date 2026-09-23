import type { ReactNode } from "react";

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <h2 className="font-display text-2xl">{title}</h2>
      {body && <p className="text-sm text-paper/60">{body}</p>}
      {action}
    </div>
  );
}
