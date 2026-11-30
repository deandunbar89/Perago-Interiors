import { NextResponse } from "next/server";
import { badRequest, isResponse, requireAgent } from "@/lib/agent-auth";
import { clearCandidatePhoto, setCandidatePhoto } from "@/lib/candidate-photo";

export const dynamic = "force-dynamic";

/** Set a candidate's profile photo. POST multipart: candidateId, file (JPG/PNG, under 5MB). */
export async function POST(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  const form = await req.formData();
  const candidateId = form.get("candidateId");
  const file = form.get("file");
  if (typeof candidateId !== "string" || !(file instanceof File)) return badRequest("Send candidateId and file");
  const res = await setCandidatePhoto(candidateId, file);
  if (res.error) return badRequest(res.error);
  return NextResponse.json({ ok: true });
}

/** Remove a candidate's profile photo. DELETE ?candidateId= */
export async function DELETE(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  const candidateId = new URL(req.url).searchParams.get("candidateId");
  if (!candidateId) return badRequest("Give candidateId");
  await clearCandidatePhoto(candidateId);
  return NextResponse.json({ ok: true });
}
