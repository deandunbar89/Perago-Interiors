import type {
  Candidate,
  Interview,
  InterviewScore,
  Offer,
  RecruitmentDocument,
  RecruitmentTask,
  User,
  Vacancy,
} from "@prisma/client";

/** What the candidate lists and boards need: enough to show the row, score and CV link. */
export type CandidateRow = Candidate & {
  vacancy: Pick<Vacancy, "id" | "title">;
  interviews: { recommendation: Interview["recommendation"]; scheduledAt: Date; scores: Pick<InterviewScore, "score">[] }[];
  documents: Pick<RecruitmentDocument, "id" | "type">[];
  offer: Pick<Offer, "status" | "salary" | "startDate" | "sentAt" | "respondedAt"> | null;
  /** The most recent entry from the notes log (or none). */
  noteLog: { type: string; body: string; createdAt: Date }[];
};

export const candidateRowInclude = {
  vacancy: { select: { id: true, title: true } },
  interviews: {
    orderBy: { scheduledAt: "desc" },
    select: { recommendation: true, scheduledAt: true, scores: { select: { score: true } } },
  },
  documents: { select: { id: true, type: true } },
  offer: { select: { status: true, salary: true, startDate: true, sentAt: true, respondedAt: true } },
  noteLog: { orderBy: { createdAt: "desc" }, take: 1, select: { type: true, body: true, createdAt: true } },
} as const;

export type TaskRow = RecruitmentTask & {
  assignee: Pick<User, "id" | "name"> | null;
  vacancy: Pick<Vacancy, "id" | "title"> | null;
  candidate: Pick<Candidate, "id" | "name"> | null;
};

export const taskRowInclude = {
  assignee: { select: { id: true, name: true } },
  vacancy: { select: { id: true, title: true } },
  candidate: { select: { id: true, name: true } },
} as const;

export type TeamMember = Pick<User, "id" | "name">;

export type FullInterview = Interview & { scores: InterviewScore[] };
