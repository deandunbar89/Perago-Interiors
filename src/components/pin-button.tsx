"use client";

import { useOptimistic, useTransition } from "react";
import { Star } from "lucide-react";
import { setDocumentPinned, setPmDocumentPinned } from "@/lib/actions/pins";

/** Star on a file row: pins the file to the project's Key Docs card. */
export default function PinButton({
  kind,
  parentId,
  documentId,
  pinned,
  size = 14,
}: {
  kind: "crm" | "pm";
  parentId: string;
  documentId: string;
  pinned: boolean;
  size?: number;
}) {
  const [, startTransition] = useTransition();
  const [on, setOn] = useOptimistic(pinned);

  function toggle() {
    startTransition(async () => {
      setOn(!on);
      if (kind === "crm") await setDocumentPinned(parentId, documentId, !on);
      else await setPmDocumentPinned(parentId, documentId, !on);
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={on ? "Remove from Key Docs" : "Add to Key Docs"}
      className={`flex items-center justify-center rounded-lg p-1.5 transition hover:bg-slate-100 ${
        on ? "text-gold" : "text-slate-300 hover:text-slate-600"
      }`}
    >
      <Star size={size} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
