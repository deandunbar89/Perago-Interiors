"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Bookmark, FileText, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import Modal from "@/components/modal";
import MultiSelect from "@/components/multi-select";
import StarRating from "@/components/star-rating";
import ViewSwitcher, { type ExplorerView } from "@/components/view-switcher";
import {
  createDraftOffer,
  deleteCandidate,
  setCandidateRating,
  setCandidateShortlisted,
  setCandidateStage,
  setCandidateVacancy,
  setOfferStatus,
} from "@/lib/actions/recruitment";
import {
  CANDIDATE_STAGES,
  CANDIDATE_STAGE_LABELS,
  OFFER_STATUSES,
  OFFER_STATUS_LABELS,
  type CandidateStage,
  type OfferStatus,
} from "@/lib/constants";
import { candidateScore } from "@/lib/recruitment-score";
import CandidateForm from "./candidate-form";
import CandidateAvatar, { candidatePhotoUrl } from "./candidate-avatar";
import { OfferStatusBadge, RecommendationBadge, ScoreChip, StageBadge } from "./parts";
import type { CandidateRow } from "./types";

type SortKey = "newest" | "score" | "rating" | "name";
export type Tab = "active" | "interviewed" | "shortlist" | "offer" | "declined" | "archived";

/** Stages that make up the live pipeline; declined and archived candidates live in their own tabs. */
const ACTIVE_STAGES = CANDIDATE_STAGES.filter((s) => s !== "REJECTED" && s !== "ARCHIVED");

function tabOf(stage: string): Tab {
  return stage === "REJECTED" ? "declined" : stage === "ARCHIVED" ? "archived" : "active";
}

const SORT_LABELS: Record<SortKey, string> = {
  newest: "Newest first",
  score: "Highest score",
  rating: "Highest rating",
  name: "Name A–Z",
};

const NOTE_TYPE_LABELS: Record<string, string> = { CALL: "Call", INTERVIEW: "Interview", STATUS: "Status", GENERAL: "Note" };

function cvHref(c: CandidateRow) {
  const cv = c.documents.find((d) => d.type === "CV");
  return cv ? `/api/recruitment-files/${cv.id}` : null;
}

function offerLetterHref(c: CandidateRow) {
  const letter = c.documents.find((d) => d.type === "OFFER_LETTER");
  return letter ? `/api/recruitment-files/${letter.id}` : null;
}

/** Grading-card total from the latest scored interview, e.g. 44 of 50. */
function cardTotal(c: CandidateRow): { total: number; outOf: number } | null {
  const iv = c.interviews.find((i) => i.scores.length > 0);
  return iv ? { total: iv.scores.reduce((t, s) => t + s.score, 0), outOf: iv.scores.length * 5 } : null;
}

type ColKey = "name" | "vacancy" | "stage" | "rating" | "review" | "applied";

function subtitle(c: CandidateRow) {
  return [c.currentRole, c.currentCompany].filter(Boolean).join(" · ");
}

export default function CandidateExplorer({
  candidates,
  vacancies,
  fixedVacancyId,
  storageKey,
  cvReading = false,
  initialTab = "active",
}: {
  candidates: CandidateRow[];
  vacancies: { id: string; title: string }[];
  /** On a vacancy's own page the list is already that vacancy's candidates, so the vacancy filter and column go. */
  fixedVacancyId?: string;
  storageKey: string;
  /** Whether CVs can be read automatically (the AI key is set on the server). */
  cvReading?: boolean;
  initialTab?: Tab;
}) {
  const [view, setView] = useState<ExplorerView>("list");
  const [ready, setReady] = useState(false);
  const [search, setSearch] = useState("");
  const [vacancyFilter, setVacancyFilter] = useState("");
  const [stageFilter, setStageFilter] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>(initialTab === "interviewed" || initialTab === "shortlist" ? "score" : "newest");
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [stageOverrides, setStageOverrides] = useState<Record<string, CandidateStage>>({});
  const [ratingOverrides, setRatingOverrides] = useState<Record<string, number | null>>({});
  const [vacancyOverrides, setVacancyOverrides] = useState<Record<string, string>>({});
  const [shortlistOverrides, setShortlistOverrides] = useState<Record<string, boolean>>({});
  const [offerStatusOverrides, setOfferStatusOverrides] = useState<Record<string, OfferStatus>>({});
  const [addOfferOpen, setAddOfferOpen] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    const saved = localStorage.getItem(storageKey) as ExplorerView | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setView(saved);
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (ready) localStorage.setItem(storageKey, view);
  }, [view, ready, storageKey]);

  const items = useMemo(
    () =>
      candidates.map((c) => {
        let row = c;
        if (stageOverrides[c.id]) row = { ...row, stage: stageOverrides[c.id] };
        if (c.id in ratingOverrides) row = { ...row, rating: ratingOverrides[c.id] };
        if (c.id in shortlistOverrides) row = { ...row, shortlisted: shortlistOverrides[c.id] };
        if (c.id in offerStatusOverrides) {
          const base = row.offer ?? { salary: null, startDate: null, sentAt: null, respondedAt: null };
          row = { ...row, offer: { ...base, status: offerStatusOverrides[c.id] } };
        }
        const vId = vacancyOverrides[c.id];
        const v = vId ? vacancies.find((x) => x.id === vId) : undefined;
        if (v) row = { ...row, vacancyId: v.id, vacancy: v };
        return row;
      }),
    [candidates, stageOverrides, ratingOverrides, shortlistOverrides, offerStatusOverrides, vacancyOverrides, vacancies]
  );

  const [deleted, setDeleted] = useState<Set<string>>(new Set());
  const live = useMemo(() => items.filter((c) => !deleted.has(c.id)), [items, deleted]);
  const declinedCount = useMemo(() => live.filter((c) => c.stage === "REJECTED").length, [live]);
  const archivedCount = useMemo(() => live.filter((c) => c.stage === "ARCHIVED").length, [live]);
  const activeCount = live.length - declinedCount - archivedCount;
  // The review list: everyone whose stage is "Interview conducted". Shortlisting doesn't remove anyone from here.
  const wasInterviewed = (c: CandidateRow) => c.stage === "INTERVIEW";
  const interviewedCount = useMemo(() => live.filter(wasInterviewed).length, [live]);
  const shortlistCount = useMemo(() => live.filter((c) => c.shortlisted && tabOf(c.stage) === "active").length, [live]);
  // The offers list holds anyone at the Offer stage, plus anyone with an offer on file whatever
  // stage they reached — an accepted offer moves them to Hired and a declined one may take them
  // out of the pipeline, but the letter still needs to be on record.
  const onOffers = (c: CandidateRow) => Boolean(c.offer) || c.stage === "OFFER";
  const offerCount = useMemo(() => live.filter(onOffers).length, [live]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = live.filter((c) => {
      // The shortlist is a view of active candidates; they stay in the Active list as well.
      if (tab === "interviewed") {
        if (!wasInterviewed(c)) return false;
      } else if (tab === "offer") {
        if (!onOffers(c)) return false;
      } else if (tab === "shortlist" ? !(c.shortlisted && tabOf(c.stage) === "active") : tabOf(c.stage) !== tab) return false;
      if (vacancyFilter && c.vacancyId !== vacancyFilter) return false;
      if (stageFilter.length && !stageFilter.includes(c.stage)) return false;
      if (!q) return true;
      return [c.name, c.email, c.phone, c.currentRole, c.currentCompany, c.vacancy.title]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });

    const score = (c: CandidateRow) => candidateScore(c.interviews) ?? -1;
    return [...list].sort((a, b) => {
      if (sort === "score") return score(b) - score(a);
      if (sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      if (sort === "name") return a.name.localeCompare(b.name);
      return b.appliedAt.getTime() - a.appliedAt.getTime();
    });
  }, [live, tab, search, vacancyFilter, stageFilter, sort]);

  function moveCandidate(candidate: CandidateRow, stage: CandidateStage) {
    if (candidate.stage === stage) return;
    let reason: string | null = null;
    if (stage === "REJECTED") {
      reason = window.prompt(`Why is ${candidate.name} being rejected? (optional)`, "");
      if (reason === null) return;
    }
    setStageOverrides((prev) => ({ ...prev, [candidate.id]: stage }));
    startTransition(() => {
      setCandidateStage(candidate.id, stage, reason);
    });
  }

  function rateCandidate(candidate: CandidateRow, rating: number | null) {
    setRatingOverrides((prev) => ({ ...prev, [candidate.id]: rating }));
    startTransition(() => {
      setCandidateRating(candidate.id, rating);
    });
  }

  function toggleShortlist(candidate: CandidateRow) {
    const next = !candidate.shortlisted;
    setShortlistOverrides((prev) => ({ ...prev, [candidate.id]: next }));
    startTransition(() => {
      setCandidateShortlisted(candidate.id, next);
    });
  }

  function changeOfferStatus(candidate: CandidateRow, status: OfferStatus) {
    if (candidate.offer?.status === status) return;
    setOfferStatusOverrides((prev) => ({ ...prev, [candidate.id]: status }));
    // Accepting an offer hires the candidate, so keep the row's stage in step straight away too.
    if (status === "ACCEPTED") setStageOverrides((prev) => ({ ...prev, [candidate.id]: "HIRED" }));
    startTransition(() => {
      setOfferStatus(candidate.id, status);
    });
  }

  function addToOffers(candidateId: string) {
    setAddOfferOpen(false);
    startTransition(() => {
      createDraftOffer(candidateId);
    });
  }

  function changeVacancy(candidate: CandidateRow, vacancyId: string) {
    if (candidate.vacancyId === vacancyId) return;
    setVacancyOverrides((prev) => ({ ...prev, [candidate.id]: vacancyId }));
    startTransition(() => {
      setCandidateVacancy(candidate.id, vacancyId);
    });
  }

  function removeCandidate(candidate: CandidateRow) {
    if (!confirm(`Delete ${candidate.name} permanently, including their CV and notes? This can't be undone.`)) return;
    setDeleted((prev) => new Set(prev).add(candidate.id));
    startTransition(() => {
      deleteCandidate(candidate.id);
    });
  }

  const declined = tab === "declined";
  const archived = tab === "archived";

  return (
    <div>
      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
        {(
          [
            ["active", "Active", activeCount],
            ["interviewed", "Interview review", interviewedCount],
            ["shortlist", "Shortlist", shortlistCount],
            ["offer", "Offers", offerCount],
            ["declined", "Declined", declinedCount],
            ["archived", "Archive", archivedCount],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              // Reviews are easiest to read best-first.
              if (key === "interviewed" || key === "shortlist") setSort("score");
            }}
            className={`rounded-md px-3 py-1 font-medium transition ${
              tab === key ? "bg-charcoal text-white" : "text-slate-500 hover:text-slate-900"
            }`}
          >
            {label} <span className={tab === key ? "text-white/70" : "text-slate-400"}>{count}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candidates…"
              className="w-52 rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold"
            />
          </div>
          {!fixedVacancyId && (
            <select
              value={vacancyFilter}
              onChange={(e) => setVacancyFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold"
            >
              <option value="">All vacancies</option>
              {vacancies.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title}
                </option>
              ))}
            </select>
          )}
          {(tab === "active" || tab === "shortlist" || tab === "interviewed") && (
            <MultiSelect
              options={ACTIVE_STAGES.map((st) => ({ value: st, label: CANDIDATE_STAGE_LABELS[st] }))}
              selected={stageFilter}
              onChange={setStageFilter}
              allLabel="All stages"
              noun="stages"
            />
          )}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold"
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-400">
            {filtered.length} of{" "}
            {declined
              ? declinedCount
              : archived
                ? archivedCount
                : tab === "offer"
                  ? offerCount
                  : tab === "shortlist"
                    ? shortlistCount
                    : tab === "interviewed"
                      ? interviewedCount
                      : activeCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* The offers list is a table of its own, so the view switcher doesn't apply there. */}
          {tab !== "offer" && <ViewSwitcher view={view} onChange={setView} views={["list", "grid", "kanban"]} />}
          <button
            onClick={() => (tab === "offer" ? setAddOfferOpen(true) : setModalOpen(true))}
            className="flex items-center gap-1.5 rounded-lg bg-charcoal px-3 py-1.5 text-sm font-medium text-white transition hover:bg-gold hover:text-charcoal"
          >
            <Plus size={15} />
            {tab === "offer" ? "Add to offers" : "Add candidate"}
          </button>
        </div>
      </div>

      {declined ? (
        <ListView
          candidates={filtered}
          showVacancy={!fixedVacancyId}
          declined
          onRestore={(c) => moveCandidate(c, "NEW")}
          onArchive={(c) => moveCandidate(c, "ARCHIVED")}
          onDelete={removeCandidate}
        />
      ) : tab === "offer" ? (
        <OfferView
          candidates={filtered}
          showVacancy={!fixedVacancyId}
          onStatus={changeOfferStatus}
          onAdd={() => setAddOfferOpen(true)}
        />
      ) : archived ? (
        <ListView
          candidates={filtered}
          showVacancy={!fixedVacancyId}
          vacancies={vacancies}
          onStage={moveCandidate}
          onRating={rateCandidate}
          onVacancy={changeVacancy}
          emptyText="The archive is empty."
        />
      ) : (
        <>
          {view === "list" && (
            <ListView
              candidates={filtered}
              showVacancy={!fixedVacancyId}
              vacancies={vacancies}
              onStage={moveCandidate}
              onRating={rateCandidate}
              onVacancy={changeVacancy}
              onShortlist={toggleShortlist}
              scoreMode={tab === "interviewed" || tab === "shortlist"}
              emptyText={
                tab === "shortlist"
                  ? "Nobody on the shortlist yet. Click the bookmark next to a name to add them."
                  : tab === "interviewed"
                    ? "Nobody is at \"Interview conducted\" yet."
                    : undefined
              }
            />
          )}
          {view === "grid" && <GridView candidates={filtered} showVacancy={!fixedVacancyId} onShortlist={toggleShortlist} />}
          {view === "kanban" && (
            <KanbanView
              candidates={filtered}
              showVacancy={!fixedVacancyId}
              declinedCount={declinedCount}
              onMove={moveCandidate}
              onShortlist={toggleShortlist}
              onShowDeclined={() => setTab("declined")}
            />
          )}
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add candidate" size="lg">
        <CandidateForm vacancies={vacancies} fixedVacancyId={fixedVacancyId} cvReading={cvReading} onDone={() => setModalOpen(false)} />
      </Modal>

      <Modal open={addOfferOpen} onClose={() => setAddOfferOpen(false)} title="Add to offers">
        <AddToOffersPicker candidates={live.filter((c) => !onOffers(c))} showVacancy={!fixedVacancyId} onPick={addToOffers} />
      </Modal>
    </div>
  );
}

/** Pick someone who hasn't got an offer yet; choosing them opens a draft offer on the list. */
function AddToOffersPicker({
  candidates,
  showVacancy,
  onPick,
}: {
  candidates: CandidateRow[];
  showVacancy: boolean;
  onPick: (candidateId: string) => void;
}) {
  const [search, setSearch] = useState("");

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = candidates.filter(
      (c) => !q || [c.name, c.currentRole, c.currentCompany, c.vacancy.title].filter(Boolean).some((v) => v!.toLowerCase().includes(q))
    );
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [candidates, search]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
          placeholder="Search candidates…"
          className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold"
        />
      </div>

      {matches.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">
          {candidates.length === 0 ? "Everyone is on the offers list already." : "Nobody matches that search."}
        </p>
      ) : (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {matches.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => onPick(c.id)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">{c.name}</span>
                  {subtitle(c) && <span className="block truncate text-xs text-slate-400">{subtitle(c)}</span>}
                  {showVacancy && <span className="block truncate text-xs text-slate-400">{c.vacancy.title}</span>}
                </span>
                <StageBadge stage={c.stage} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-slate-400">
        They go on the list as a draft offer. Open their page to add the salary, start date and the letter itself.
      </p>
    </div>
  );
}

/** The offers list: one row per candidate with an offer on file, so the letters can be tracked. */
function OfferView({
  candidates,
  showVacancy,
  onStatus,
  onAdd,
}: {
  candidates: CandidateRow[];
  showVacancy: boolean;
  onStatus: (candidate: CandidateRow, status: OfferStatus) => void;
  onAdd: () => void;
}) {
  if (candidates.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <p className="text-sm text-slate-400">No offers yet.</p>
        <button onClick={onAdd} className="mt-2 text-sm font-medium text-slate-600 underline hover:text-slate-900">
          Add a candidate to the offers list
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[880px] text-sm">
        <thead>
          <tr className="border-b border-champagne bg-charcoal text-left text-xs font-semibold uppercase tracking-wide text-cream">
            <th className="px-4 py-2.5">Candidate</th>
            {showVacancy && <th className="px-4 py-2.5">Vacancy</th>}
            <th className="px-4 py-2.5">Offer status</th>
            <th className="px-4 py-2.5">Salary</th>
            <th className="px-4 py-2.5">Start date</th>
            <th className="px-4 py-2.5">Sent</th>
            <th className="px-4 py-2.5">Offer letter</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {candidates.map((c) => {
            const letter = offerLetterHref(c);
            return (
              <tr key={c.id} className="transition hover:bg-slate-50">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <CandidateAvatar name={c.name} photoUrl={candidatePhotoUrl(c)} size={32} />
                    <div className="min-w-0">
                      <Link href={`/recruitment/candidates/${c.id}`} className="font-medium text-slate-900 hover:underline">
                        {c.name}
                      </Link>
                      {subtitle(c) && <p className="truncate text-xs text-slate-400">{subtitle(c)}</p>}
                    </div>
                  </div>
                </td>
                {showVacancy && (
                  <td className="px-4 py-2.5">
                    <Link href={`/recruitment/vacancies/${c.vacancy.id}`} className="text-slate-600 hover:underline">
                      {c.vacancy.title}
                    </Link>
                  </td>
                )}
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <select
                      value={c.offer?.status ?? ""}
                      onChange={(e) => onStatus(c, e.target.value as OfferStatus)}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs outline-none focus:border-gold focus:ring-1 focus:ring-gold"
                    >
                      {/* Someone moved to the Offer stage by hand has no offer recorded yet;
                          picking a status here is what creates it. */}
                      {!c.offer && (
                        <option value="" disabled>
                          Not started
                        </option>
                      )}
                      {OFFER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {OFFER_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <StageBadge stage={c.stage} />
                  </div>
                </td>
                <td className="px-4 py-2.5 text-slate-600">{c.offer?.salary || <span className="text-slate-300">—</span>}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                  {c.offer?.startDate ? format(c.offer.startDate, "d MMM yyyy") : <span className="text-slate-300">—</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                  {c.offer?.sentAt ? format(c.offer.sentAt, "d MMM yyyy") : <span className="text-slate-300">Not sent</span>}
                </td>
                <td className="px-4 py-2.5">
                  {letter ? (
                    <a
                      href={letter}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      <FileText size={14} />
                      Open
                    </a>
                  ) : (
                    <Link href={`/recruitment/candidates/${c.id}`} className="text-xs text-slate-400 underline hover:text-slate-700">
                      Upload
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ListView({
  candidates,
  showVacancy,
  declined = false,
  onRestore,
  onArchive,
  onDelete,
  emptyText,
  vacancies = [],
  onStage,
  onRating,
  onVacancy,
  onShortlist,
  scoreMode = false,
}: {
  candidates: CandidateRow[];
  showVacancy: boolean;
  declined?: boolean;
  /** Show the grading-card total (/50) instead of the star rating. */
  scoreMode?: boolean;
  onRestore?: (candidate: CandidateRow) => void;
  onArchive?: (candidate: CandidateRow) => void;
  onDelete?: (candidate: CandidateRow) => void;
  emptyText?: string;
  vacancies?: { id: string; title: string }[];
  onStage?: (candidate: CandidateRow, stage: CandidateStage) => void;
  onRating?: (candidate: CandidateRow, rating: number | null) => void;
  onVacancy?: (candidate: CandidateRow, vacancyId: string) => void;
  onShortlist?: (candidate: CandidateRow) => void;
}) {
  const [col, setCol] = useState<{ key: ColKey; dir: 1 | -1 } | null>(null);
  const rows = useMemo(() => {
    if (!col) return candidates;
    const val = (c: CandidateRow): number | string => {
      switch (col.key) {
        case "name":
          return c.name.toLowerCase();
        case "vacancy":
          return c.vacancy.title.toLowerCase();
        case "stage":
          return CANDIDATE_STAGES.indexOf(c.stage);
        case "rating":
          return scoreMode ? (cardTotal(c)?.total ?? -1) : (c.rating ?? 0);
        case "review":
          return candidateScore(c.interviews) ?? -1;
        case "applied":
          return c.appliedAt.getTime();
      }
    };
    return [...candidates].sort((a, b) => {
      const x = val(a), y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * col.dir;
    });
  }, [candidates, col, scoreMode]);

  const sortTh = (k: ColKey, label: React.ReactNode) => <SortTh k={k} col={col} setCol={setCol}>{label}</SortTh>;

  if (candidates.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400 shadow-sm">
        {emptyText ?? (declined ? "Nobody has been declined." : "No candidates yet.")}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-champagne bg-charcoal text-left text-xs font-semibold uppercase tracking-wide text-cream">
            {sortTh("name", "Candidate")}
            {showVacancy && sortTh("vacancy", "Vacancy")}
            {declined ? <th className="px-4 py-2.5">Reason</th> : sortTh("stage", "Stage")}
            {sortTh("rating", scoreMode ? "Score /50" : "Rating")}
            <th className="px-4 py-2.5">Latest update</th>
            {sortTh("review", "Review")}
            {sortTh("applied", "Applied")}
            <th className="px-4 py-2.5">CV</th>
            {declined && <th className="px-4 py-2.5" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((c) => {
            const cv = cvHref(c);
            return (
              <tr key={c.id} className="transition hover:bg-slate-50">
                <td className="px-4 py-2.5">
                  <div className="flex items-start gap-2">
                    {onShortlist && <ShortlistButton on={c.shortlisted} onClick={() => onShortlist(c)} />}
                    <CandidateAvatar name={c.name} photoUrl={candidatePhotoUrl(c)} size={32} />
                    <div>
                      <Link href={`/recruitment/candidates/${c.id}`} className="font-medium text-slate-900 hover:underline">
                        {c.name}
                      </Link>
                      {subtitle(c) && <p className="text-xs text-slate-400">{subtitle(c)}</p>}
                    </div>
                  </div>
                </td>
                {showVacancy && (
                  <td className="px-4 py-2.5">
                    {onVacancy ? (
                      <select
                        value={c.vacancyId}
                        onChange={(e) => onVacancy(c, e.target.value)}
                        className="max-w-[14rem] rounded-md border border-transparent bg-transparent px-1 py-1 text-sm text-slate-600 hover:border-slate-300 focus:border-gold focus:outline-none"
                      >
                        {vacancies.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Link href={`/recruitment/vacancies/${c.vacancy.id}`} className="text-slate-600 hover:underline">
                        {c.vacancy.title}
                      </Link>
                    )}
                  </td>
                )}
                <td className="px-4 py-2.5">
                  {declined ? (
                    <span className="text-slate-600">
                      {c.rejectionReason || <span className="text-slate-300">No reason given</span>}
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1">
                      {onStage ? (
                        <select
                          value={c.stage}
                          onChange={(e) => onStage(c, e.target.value as CandidateStage)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-gold focus:outline-none"
                        >
                          {CANDIDATE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {CANDIDATE_STAGE_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StageBadge stage={c.stage} />
                      )}
                      {c.offer && c.stage === "OFFER" && <OfferStatusBadge status={c.offer.status} />}
                    </div>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {scoreMode ? (
                    (() => {
                      const t = cardTotal(c);
                      return t ? (
                        <span className="whitespace-nowrap text-sm font-semibold text-slate-900">
                          {t.total}
                          <span className="font-normal text-slate-400"> / {t.outOf}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Not scored</span>
                      );
                    })()
                  ) : (
                    <StarRating value={c.rating} size={14} onChange={onRating ? (r) => onRating(c, r) : undefined} />
                  )}
                </td>
                <td className="max-w-[16rem] px-4 py-2.5">
                  {c.noteLog?.[0] ? (
                    <Link href={`/recruitment/candidates/${c.id}`} className="block" title={c.noteLog[0].body}>
                      <span className="text-xs text-slate-400">
                        {NOTE_TYPE_LABELS[c.noteLog[0].type] ?? "Note"} · {format(c.noteLog[0].createdAt, "d MMM")}
                      </span>
                      <span className="line-clamp-2 text-xs text-slate-700">{c.noteLog[0].body}</span>
                    </Link>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-col items-start gap-1">
                    <ScoreChip score={candidateScore(c.interviews)} />
                    {c.interviews.find((i) => i.recommendation)?.recommendation && (
                      <RecommendationBadge value={c.interviews.find((i) => i.recommendation)!.recommendation!} />
                    )}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">{format(c.appliedAt, "d MMM yyyy")}</td>
                <td className="px-4 py-2.5">
                  {cv ? (
                    <a href={cv} target="_blank" rel="noreferrer" title="Open CV" className="text-slate-500 hover:text-slate-900">
                      <FileText size={16} />
                    </a>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                {declined && (
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => onRestore?.(c)}
                        title="Move back to New"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                      >
                        <RotateCcw size={12} />
                        Restore
                      </button>
                      {onArchive && (
                        <button
                          onClick={() => onArchive(c)}
                          title="Keep their details and CV in the archive"
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                        >
                          Archive
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(c)}
                          title="Delete permanently"
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function GridView({
  candidates,
  showVacancy,
  onShortlist,
}: {
  candidates: CandidateRow[];
  showVacancy: boolean;
  onShortlist?: (candidate: CandidateRow) => void;
}) {
  if (candidates.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400 shadow-sm">
        No candidates yet.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {candidates.map((c) => (
        <Link
          key={c.id}
          href={`/recruitment/candidates/${c.id}`}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5">
              {onShortlist && (
                <ShortlistButton
                  on={c.shortlisted}
                  onClick={(e) => {
                    e.preventDefault();
                    onShortlist(c);
                  }}
                />
              )}
              <CandidateAvatar name={c.name} photoUrl={candidatePhotoUrl(c)} size={36} />
              <p className="font-medium text-slate-900">{c.name}</p>
            </div>
            <StageBadge stage={c.stage} />
          </div>
          {subtitle(c) && <p className="mt-0.5 text-xs text-slate-500">{subtitle(c)}</p>}
          {showVacancy && <p className="mt-1 text-xs text-slate-400">{c.vacancy.title}</p>}
          <div className="mt-3 flex items-center justify-between">
            <StarRating value={c.rating} size={14} />
            <ScoreChip score={candidateScore(c.interviews)} />
          </div>
        </Link>
      ))}
    </div>
  );
}

function KanbanView({
  candidates,
  showVacancy,
  declinedCount,
  onMove,
  onShortlist,
  onShowDeclined,
}: {
  candidates: CandidateRow[];
  showVacancy: boolean;
  declinedCount: number;
  onMove: (candidate: CandidateRow, stage: CandidateStage) => void;
  onShortlist?: (candidate: CandidateRow) => void;
  onShowDeclined: () => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<CandidateStage | null>(null);

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {ACTIVE_STAGES.map((stage) => {
        const items = candidates.filter((c) => c.stage === stage);
        return (
          <div
            key={stage}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOverStage(stage);
            }}
            onDragLeave={() => setOverStage((s) => (s === stage ? null : s))}
            onDrop={(e) => {
              e.preventDefault();
              const dragged = candidates.find((c) => c.id === dragId);
              if (dragged) onMove(dragged, stage);
              setDragId(null);
              setOverStage(null);
            }}
            className={`w-64 shrink-0 rounded-xl border p-3 transition ${
              overStage === stage ? "border-gold bg-amber-50/40" : "border-slate-200 bg-slate-50"
            }`}
          >
            <h3 className="mb-3 flex items-center gap-1.5 px-1 text-sm font-semibold text-slate-700">
              {CANDIDATE_STAGE_LABELS[stage]}
              <span className="rounded-full bg-slate-200 px-1.5 text-xs font-medium text-slate-600">{items.length}</span>
            </h3>
            <div className="space-y-2">
              {items.length === 0 && <p className="px-1 text-xs text-slate-400">Nobody here.</p>}
              {items.map((c) => (
                <div
                  key={c.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", c.id);
                    setDragId(c.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverStage(null);
                  }}
                  className={`cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm active:cursor-grabbing ${
                    dragId === c.id ? "opacity-40" : ""
                  }`}
                >
                  <div className="flex items-start gap-1.5">
                    {onShortlist && <ShortlistButton on={c.shortlisted} size={13} onClick={() => onShortlist(c)} />}
                    <CandidateAvatar name={c.name} photoUrl={candidatePhotoUrl(c)} size={24} />
                    <Link href={`/recruitment/candidates/${c.id}`} className="block text-sm font-medium text-slate-900 hover:underline">
                      {c.name}
                    </Link>
                  </div>
                  {subtitle(c) && <p className="mt-0.5 truncate text-[11px] text-slate-500">{subtitle(c)}</p>}
                  {showVacancy && <p className="mt-0.5 truncate text-[11px] text-slate-400">{c.vacancy.title}</p>}
                  <div className="mt-2 flex items-center justify-between">
                    <StarRating value={c.rating} size={12} />
                    <ScoreChip score={candidateScore(c.interviews)} />
                  </div>
                  {/* Dragging doesn't work on a phone, so small screens get a dropdown instead. */}
                  <select
                    value={c.stage}
                    onChange={(e) => onMove(c, e.target.value as CandidateStage)}
                    className="mt-2 w-full rounded-md border border-slate-300 px-2 py-1 text-xs md:hidden"
                  >
                    {CANDIDATE_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {CANDIDATE_STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* Declined candidates leave the board; drop a card here to decline, or open the tab to see them. */}
      <div
        onDragOver={(e) => {
          if (!dragId) return;
          e.preventDefault();
          setOverStage("REJECTED");
        }}
        onDragLeave={() => setOverStage((s) => (s === "REJECTED" ? null : s))}
        onDrop={(e) => {
          e.preventDefault();
          const dragged = candidates.find((c) => c.id === dragId);
          if (dragged) onMove(dragged, "REJECTED");
          setDragId(null);
          setOverStage(null);
        }}
        className={`flex w-48 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-3 text-center transition ${
          overStage === "REJECTED" ? "border-red-300 bg-red-50" : "border-slate-300 bg-white"
        }`}
      >
        <p className="text-sm font-semibold text-slate-600">Declined</p>
        <p className="text-xs text-slate-400">Drop a card here to decline</p>
        <button onClick={onShowDeclined} className="text-xs font-medium text-slate-600 underline hover:text-slate-900">
          View {declinedCount} declined
        </button>
      </div>
    </div>
  );
}

function ShortlistButton({
  on,
  onClick,
  size = 15,
}: {
  on: boolean;
  onClick: (e: React.MouseEvent) => void;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={on ? "On the shortlist (click to remove)" : "Add to shortlist"}
      className={`mt-0.5 shrink-0 transition ${on ? "text-slate-900" : "text-slate-300 hover:text-slate-500"}`}
    >
      <Bookmark size={size} fill={on ? "var(--color-gold)" : "none"} />
    </button>
  );
}

function SortTh({
  k,
  col,
  setCol,
  children,
}: {
  k: ColKey;
  col: { key: ColKey; dir: 1 | -1 } | null;
  setCol: (c: { key: ColKey; dir: 1 | -1 }) => void;
  children: React.ReactNode;
}) {
  const active = col?.key === k;
  return (
    <th className="px-4 py-2.5">
      <button
        type="button"
        onClick={() =>
          setCol(active ? { key: k, dir: col!.dir === 1 ? -1 : 1 } : { key: k, dir: k === "name" || k === "vacancy" || k === "stage" ? 1 : -1 })
        }
        className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-champagne"
        title="Sort"
      >
        {children}
        <span className={active ? "text-champagne" : "text-cream/40"}>{active ? (col!.dir === 1 ? "▲" : "▼") : "↕"}</span>
      </button>
    </th>
  );
}
