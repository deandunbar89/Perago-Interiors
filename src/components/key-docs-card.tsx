import { format } from "date-fns";
import { FileText, Lock, Star } from "lucide-react";

export type KeyDoc = { id: string; name: string; href: string; date: Date };
export type KeyDocSlot = { label: string; doc: KeyDoc | null; restricted?: boolean };

function DocLink({ doc }: { doc: KeyDoc }) {
  return (
    <a
      href={doc.href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 items-center gap-2 text-sm text-slate-800 hover:text-gold"
      title={doc.name}
    >
      <FileText size={14} className="shrink-0 text-slate-400" />
      <span className="truncate">{doc.name}</span>
      <span className="shrink-0 text-xs text-slate-400">{format(doc.date, "MMM d")}</span>
    </a>
  );
}

/** Key Docs card: fixed slots that always show the newest file, plus anything starred. */
export default function KeyDocsCard({ slots, pinned }: { slots: KeyDocSlot[]; pinned: KeyDoc[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">Key Docs</h3>
      <dl className="divide-y divide-slate-100">
        {slots.map((s) => (
          <div key={s.label} className="grid grid-cols-[150px_1fr] items-center gap-3 py-2">
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
              {s.label}
              {s.restricted && <Lock size={11} className="text-slate-400" aria-label="Pricing only" />}
            </dt>
            <dd className="min-w-0">
              {s.doc ? <DocLink doc={s.doc} /> : <span className="text-sm text-slate-300">Not uploaded yet</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 border-t border-slate-100 pt-3">
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
          <Star size={11} /> Pinned
        </p>
        {pinned.length === 0 ? (
          <p className="text-xs text-slate-400">Star any file to pin it here.</p>
        ) : (
          <ul className="space-y-1.5">
            {pinned.map((d) => (
              <li key={d.id}>
                <DocLink doc={d} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
