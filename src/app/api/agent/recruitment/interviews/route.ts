import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { badRequest, isResponse, requireAgent } from "@/lib/agent-auth";
import {
  CANDIDATE_STAGES,
  INTERVIEW_CHECKLIST,
  INTERVIEW_RECOMMENDATIONS,
  INTERVIEW_ROUNDS,
  ROLE_SCORE_KEYS,
  SCORE_CRITERIA,
} from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * Booked interviews between two Dubai dates (inclusive), with each candidate's documents.
 * GET /api/agent/recruitment/interviews?from=YYYY-MM-DD&to=YYYY-MM-DD
 * Download a document with GET /api/agent/recruitment/files/<documentId>.
 */
export async function GET(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to") ?? from;
  if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !to || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return badRequest("Give from=YYYY-MM-DD (and optional to=YYYY-MM-DD)");
  }
  // Dubai is UTC+4 all year.
  const start = new Date(`${from}T00:00:00+04:00`);
  const end = new Date(new Date(`${to}T00:00:00+04:00`).getTime() + 24 * 3600 * 1000);
  const interviews = await prisma.interview.findMany({
    where: {
      scheduledAt: { gte: start, lt: end },
      candidate: { stage: { notIn: ["REJECTED", "ARCHIVED"] } },
    },
    orderBy: { scheduledAt: "asc" },
    select: {
      id: true,
      round: true,
      scheduledAt: true,
      interviewer: true,
      recommendation: true,
      checklist: true,
      notes: true,
      scores: { select: { criterion: true, score: true } },
      candidate: {
        select: {
          id: true,
          name: true,
          phone: true,
          stage: true,
          vacancy: { select: { title: true } },
          documents: {
            orderBy: { createdAt: "desc" },
            select: { id: true, type: true, originalName: true, mimeType: true, size: true, createdAt: true },
          },
        },
      },
    },
  });
  return NextResponse.json({ count: interviews.length, interviews });
}

const SCORE_KEYS: string[] = [...SCORE_CRITERIA.map((c) => c.key), ...ROLE_SCORE_KEYS];
const CHECK_KEYS: string[] = INTERVIEW_CHECKLIST.map((c) => c.key);

/**
 * Record an interview review (the grading card).
 * PATCH /api/agent/recruitment/interviews
 * { interviewId? | candidateId (+ round, default FIRST: the latest interview of that round),
 *   scores?: { EXPERIENCE|SKILLS|COMMUNICATION|CULTURE|POTENTIAL|ROLE_1..ROLE_5: 1-5 },
 *   checklist?: [ON_TIME, PRESENTABLE, ...], recommendation?: STRONG_YES|YES|MAYBE|NO,
 *   notes?, interviewer?,
 *   candidate?: { noticePeriod?, expectedSalary?, rating? (1-5), shortlisted?, stage?, rejectionReason? } }
 * Scores sent replace the interview's scores; checklist sent replaces the checklist.
 */
export async function PATCH(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return badRequest("Send JSON");
  }

  let interviewId = typeof body.interviewId === "string" ? body.interviewId : null;
  if (!interviewId) {
    if (typeof body.candidateId !== "string") return badRequest("Give interviewId or candidateId");
    const round = INTERVIEW_ROUNDS.includes(body.round as never) ? (body.round as (typeof INTERVIEW_ROUNDS)[number]) : "FIRST";
    const found = await prisma.interview.findFirst({
      where: { candidateId: body.candidateId, round },
      orderBy: { scheduledAt: "desc" },
      select: { id: true },
    });
    if (!found) return badRequest(`No ${round} interview found for that candidate`);
    interviewId = found.id;
  }
  const interview = await prisma.interview.findUnique({ where: { id: interviewId }, select: { id: true, candidateId: true } });
  if (!interview) return badRequest("Interview not found");

  const data: Record<string, unknown> = {};
  if (typeof body.notes === "string") data.notes = body.notes.trim() || null;
  if (typeof body.interviewer === "string") data.interviewer = body.interviewer.trim() || null;
  if (body.recommendation === null || INTERVIEW_RECOMMENDATIONS.includes(body.recommendation as never)) {
    if (body.recommendation !== undefined) data.recommendation = body.recommendation;
  }
  if (Array.isArray(body.checklist)) data.checklist = body.checklist.filter((k): k is string => typeof k === "string" && CHECK_KEYS.includes(k));

  let scores: { criterion: string; score: number }[] | null = null;
  if (body.scores && typeof body.scores === "object") {
    scores = Object.entries(body.scores as Record<string, unknown>)
      .filter(([k, v]) => SCORE_KEYS.includes(k) && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5)
      .map(([criterion, score]) => ({ criterion, score: score as number }));
  }

  const cand = (body.candidate && typeof body.candidate === "object" ? body.candidate : {}) as Record<string, unknown>;
  const candData: Record<string, unknown> = {};
  if (typeof cand.noticePeriod === "string") candData.noticePeriod = cand.noticePeriod.trim() || null;
  if (typeof cand.expectedSalary === "string") candData.expectedSalary = cand.expectedSalary.trim() || null;
  if (cand.rating === null || (Number.isInteger(cand.rating) && (cand.rating as number) >= 1 && (cand.rating as number) <= 5)) {
    if (cand.rating !== undefined) candData.rating = cand.rating;
  }
  if (typeof cand.stage === "string" && CANDIDATE_STAGES.includes(cand.stage as never)) {
    candData.stage = cand.stage;
    if (cand.stage === "REJECTED" && typeof cand.rejectionReason === "string") candData.rejectionReason = cand.rejectionReason.trim() || null;
  }
  if (typeof cand.shortlisted === "boolean") {
    candData.shortlisted = cand.shortlisted;
    candData.shortlistedAt = cand.shortlisted ? new Date() : null;
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length) await tx.interview.update({ where: { id: interview.id }, data });
    if (scores) {
      await tx.interviewScore.deleteMany({ where: { interviewId: interview.id } });
      if (scores.length) await tx.interviewScore.createMany({ data: scores.map((s) => ({ ...s, interviewId: interview.id })) });
    }
    if (Object.keys(candData).length) await tx.candidate.update({ where: { id: interview.candidateId }, data: candData });
  });

  const saved = await prisma.interview.findUnique({
    where: { id: interview.id },
    select: { id: true, recommendation: true, checklist: true, notes: true, scores: { select: { criterion: true, score: true } } },
  });
  return NextResponse.json({ ok: true, interview: saved });
}
