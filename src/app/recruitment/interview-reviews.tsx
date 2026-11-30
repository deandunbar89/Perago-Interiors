"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { setCandidateShortlisted } from "@/lib/actions/recruitment";
import type { CandidateStage, InterviewRecommendation } from "@/lib/constants";
import { RecommendationBadge, StageBadge } from "./parts";

export type ReviewRow = {
  candidateId: string;
  name: string;
  vacancyId: string;
  vacancyTitle: string;
  stage: CandidateStage;
  shortlisted: boolean;
  total: number | null;
  outOf: number;
  recommendation: InterviewRecommendation | null;
  interviewedLabel: string;
  noticePeriod: string | null;
  expectedSalary: string | null;
  secondInterview: string | null; // label of the booked 2nd interview, or null
};

/** Everyone interviewed so far, ranked by grading-card total, with shortlist and 2nd-interview status. */
export default function InterviewReviews({ rows, vacancies }: { rows: ReviewRow[]; vacancies: { id: string; title: string }[] }) {
  const [vacancy, setVacancy] = useState("");
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [, start] = useTransition();

  const list = useMemo(
    () =>
      rows
        .map((r) => (r.candidateId in overrides ? { ...r, shortlisted: overrides[r.candidateId] } : r))
        .filter((r) => (!vacancy || r.vacancyId === vacancy) && (!shortlistOnly || r.shortlisted))
        .sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || a.name.localeCompare(b.name)),
    [rows, overrides, vacancy, shortlistOnly]
  );
  const shortlisted = rows.filter((r) => (r.candidateId in overrides ? overrides[r.candidateId] : r.shortlisted)).length;
  const toBook = rows.filter(
    (r) => (r.candidateId in overrides ? overrides[r.candidateId] : r.shortlisted) && !r.secondInterview && r.stage !== "REJECTED"
  ).length;

  function toggle(r: ReviewRow) {
    const next = !r.shortlisted;
    setOverrides((p) => ({ ...p, [r.candidateId]: next }));
    start(() => {
      setCandidateShortlisted(r.candidateId, next);
    });
  }

  if (rows.length === 0) return null;

  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Interview reviews &amp; shortlist</h2>
          <p className="text-xs text-slate-400">
            {rows.length} interviewed · {shortlisted} shortlisted · {toBook} 2nd interview{toBook === 1 ? "" : "s"} to book
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={vacancy}
            onChange={(e) => setVacancy(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold"
          >
            <option value="">All roles</option>
            {vacancies.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={shortlistOnly} onChange={(e) => setShortlistOnly(e.target.checked)} className="h-4 w-4 accent-charcoal" />
            Shortlist only
          </label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-champagne bg-charcoal text-left text-xs font-semibold uppercase tracking-wide text-cream">
              <th className="px-3 py-2.5" />
              <th className="px-3 py-2.5">Candidate</th>
              <th className="px-3 py-2.5">Role</th>
              <th className="px-3 py-2.5">Score</th>
              <th className="px-3 py-2.5">Recommendation</th>
              <th className="px-3 py-2.5">Notice</th>
              <th className="px-3 py-2.5">Salary</th>
              <th className="px-3 py-2.5">2nd interview</th>
              <th className="px-3 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((r) => {
              const declined = r.stage === "REJECTED";
              return (
                <tr key={r.candidateId} className={declined ? "bg-slate-50 text-slate-400" : "hover:bg-slate-50"}>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => toggle(r)}
                      title={r.shortlisted ? "On the shortlist (click to remove)" : "Add to shortlist"}
                      className={r.shortlisted ? "text-slate-900" : "text-slate-300 hover:text-slate-500"}
                    >
                      <Bookmark size={15} fill={r.shortlisted ? "var(--color-gold)" : "none"} />
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <Link href={`/recruitment/candidates/${r.candidateId}`} className={`font-medium hover:underline ${declined ? "text-slate-500" : "text-slate-900"}`}>
                      {r.name}
                    </Link>
                    <p className="text-[11px] text-slate-400">Interviewed {r.interviewedLabel}</p>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">{r.vacancyTitle}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-semibold text-slate-800">
                    {r.total === null ? <span className="text-xs font-normal text-slate-400">Not scored</span> : `${r.total} / ${r.outOf}`}
                  </td>
                  <td className="px-3 py-2">{r.recommendation ? <RecommendationBadge value={r.recommendation} /> : <span className="text-slate-300">—</span>}</td>
                  <td className="px-3 py-2 text-xs text-slate-600">{r.noticePeriod ?? "—"}</td>
                  <td className="max-w-[12rem] px-3 py-2 text-xs text-slate-600">{r.expectedSalary ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs">
                    {r.secondInterview ? (
                      <span className="font-medium text-slate-800">{r.secondInterview}</span>
                    ) : r.shortlisted && !declined ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">To book</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <StageBadge stage={r.stage} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
