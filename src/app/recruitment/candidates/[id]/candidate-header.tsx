"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Camera, Pencil, Trash2 } from "lucide-react";
import type { Candidate, Offer } from "@prisma/client";
import Modal from "@/components/modal";
import StarRating from "@/components/star-rating";
import {
  deleteCandidate,
  removeCandidatePhoto,
  setCandidateRating,
  setCandidateShortlisted,
  setCandidateStage,
  uploadCandidatePhoto,
} from "@/lib/actions/recruitment";
import CandidateAvatar, { candidatePhotoUrl } from "../../candidate-avatar";
import { CANDIDATE_STAGES, CANDIDATE_STAGE_LABELS, type CandidateStage } from "@/lib/constants";
import CandidateForm from "../../candidate-form";
import { OfferStatusBadge, ScoreChip } from "../../parts";

export default function CandidateHeader({
  candidate,
  vacancy,
  vacancies,
  score,
  offer,
}: {
  candidate: Candidate;
  vacancy: { id: string; title: string };
  vacancies: { id: string; title: string }[];
  score: number | null;
  offer: Offer | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(candidate.rating);
  const [shortlisted, setShortlisted] = useState(candidate.shortlisted);
  const [, startTransition] = useTransition();

  function changeStage(stage: CandidateStage) {
    let reason: string | null = null;
    if (stage === "REJECTED") {
      reason = window.prompt(`Why is ${candidate.name} being rejected? (optional)`, candidate.rejectionReason ?? "");
      if (reason === null) return;
    }
    startTransition(() => {
      setCandidateStage(candidate.id, stage, reason);
    });
  }

  function changeRating(value: number | null) {
    setRating(value);
    startTransition(() => {
      setCandidateRating(candidate.id, value);
    });
  }

  function toggleShortlist() {
    const next = !shortlisted;
    setShortlisted(next);
    startTransition(() => {
      setCandidateShortlisted(candidate.id, next);
    });
  }

  const [photoError, setPhotoError] = useState<string | null>(null);
  function choosePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.set("photo", file);
    setPhotoError(null);
    startTransition(async () => {
      const res = await uploadCandidatePhoto(candidate.id, fd);
      if (res?.error) setPhotoError(res.error);
      else router.refresh();
    });
  }

  function handleDelete() {
    if (!confirm(`Delete ${candidate.name} and all their documents, interviews and offer? This can't be undone.`)) return;
    startTransition(async () => {
      await deleteCandidate(candidate.id);
      router.push(`/recruitment/vacancies/${vacancy.id}`);
    });
  }

  const subtitle = [candidate.currentRole, candidate.currentCompany].filter(Boolean).join(" · ");

  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-4">
      <div className="group relative">
        <CandidateAvatar name={candidate.name} photoUrl={candidatePhotoUrl(candidate)} size={88} />
        <label
          title={candidate.photoStoredName ? "Change photo" : "Add photo"}
          className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-slate-900"
        >
          <Camera size={14} />
          <input type="file" accept="image/*" className="hidden" onChange={choosePhoto} />
        </label>
        {candidate.photoStoredName && (
          <button
            type="button"
            onClick={() => {
              if (!confirm("Remove this photo?")) return;
              startTransition(async () => {
                await removeCandidatePhoto(candidate.id);
                router.refresh();
              });
            }}
            className="mt-1 block w-full text-center text-[11px] text-slate-400 hover:text-slate-700"
          >
            Remove
          </button>
        )}
        {photoError && <p className="mt-1 w-28 text-[11px] text-red-600">{photoError}</p>}
      </div>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{candidate.name}</h1>
        {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
        <p className="mt-0.5 text-sm text-slate-500">
          Applying for{" "}
          <Link href={`/recruitment/vacancies/${vacancy.id}`} className="font-medium text-slate-700 hover:underline">
            {vacancy.title}
          </Link>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <StarRating value={rating} onChange={changeRating} size={20} />
          <ScoreChip score={score} />
          {offer && <OfferStatusBadge status={offer.status} />}
          <button
            type="button"
            onClick={toggleShortlist}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
              shortlisted ? "border-gold bg-gold/15 text-slate-900" : "border-slate-300 text-slate-600 hover:border-slate-400"
            }`}
          >
            <Bookmark size={13} fill={shortlisted ? "var(--color-gold)" : "none"} />
            {shortlisted ? "Shortlisted" : "Add to shortlist"}
          </button>
        </div>
      </div>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={candidate.stage}
          onChange={(e) => changeStage(e.target.value as CandidateStage)}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium outline-none focus:border-gold focus:ring-1 focus:ring-gold"
        >
          {CANDIDATE_STAGES.map((s) => (
            <option key={s} value={s}>
              {CANDIDATE_STAGE_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          onClick={() => setEditing(true)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
        >
          <Pencil size={14} />
          Edit
        </button>
        <button
          onClick={handleDelete}
          title="Delete candidate"
          className="rounded-lg border border-slate-300 p-2 text-slate-400 transition hover:border-red-200 hover:text-red-600"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit candidate" size="lg">
        <CandidateForm vacancies={vacancies} candidate={candidate} onDone={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
