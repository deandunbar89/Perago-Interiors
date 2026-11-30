import { revalidatePath } from "next/cache";
import { resolveTarget } from "@/lib/agent-targets";
import { markTenderReviewing } from "@/lib/quotes";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { badRequest, dateOnly, isResponse, requireAgent } from "@/lib/agent-auth";
import { syncProjectDates } from "@/lib/tasks-sync";
import { DEFAULT_CRM_COMMERCIAL_SECTIONS, DOC_CATEGORIES, DOC_CATEGORY_LABELS } from "@/lib/constants";
import { createCrmProjectDriveTemplate, createCrmCommercialDriveTemplate } from "@/lib/google-drive";
import { notifyAll } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Every tender and PM project with its id, plus the team — so a coworker can file
 * tasks, deadlines and notes against the right one. */
export async function GET(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;

  const [tenders, projects, team] = await Promise.all([
    prisma.project.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        reference: true,
        stage: true,
        location: true,
        submissionDeadline: true,
        client: { select: { name: true } },
        pmProject: { select: { id: true } },
      },
    }),
    prisma.pmProject.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        status: true,
        location: true,
        targetEndDate: true,
        client: { select: { name: true } },
        linkedTenderId: true,
      },
    }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true, role: true } }),
  ]);

  return NextResponse.json({
    tenders: tenders.map((t) => ({
      target: `crm:${t.id}`,
      id: t.id,
      title: t.title,
      reference: t.reference,
      client: t.client?.name ?? null,
      stage: t.stage,
      location: t.location,
      submissionDeadline: dateOnly(t.submissionDeadline),
      pmProjectId: t.pmProject?.id ?? null,
    })),
    projects: projects.map((p) => ({
      target: `pm:${p.id}`,
      id: p.id,
      title: p.title,
      client: p.client?.name ?? null,
      status: p.status,
      location: p.location,
      targetEndDate: dateOnly(p.targetEndDate),
      linkedTenderId: p.linkedTenderId,
    })),
    team,
  });
}

/**
 * PATCH /api/agent/projects  JSON { target: "crm:<id>", stage: "REVIEWING" }
 * Commercial calls this when it starts working on a quote: a Lead tender moves to Reviewing.
 * Only moves a tender forward from Lead; any other stage is left as it is.
 */
export async function PATCH(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  let body: { target?: string; stage?: string };
  try {
    body = await req.json();
  } catch {
    return badRequest('Send JSON { target: "crm:<id>", stage: "REVIEWING" }');
  }
  if (body.stage !== "REVIEWING") return badRequest('stage must be "REVIEWING" (Submitted is set by marking a quote issued)');
  const target = await resolveTarget(body.target ?? null, true);
  if (typeof target === "string") return badRequest(target);
  if (!target.projectId) return badRequest("target must be a tender (crm:<id>)");
  const moved = await markTenderReviewing(target.projectId, actor.userId);
  const project = await prisma.project.findUnique({ where: { id: target.projectId }, select: { stage: true } });
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${target.projectId}`);
  return NextResponse.json({ moved, stage: project?.stage ?? null });
}

/**
 * Creates a new tender (CRM project), the same way the "New tender" form does.
 * POST /api/agent/projects  JSON { title, location?, description?, value?, reference?, stage?: "LEAD"|"REVIEWING",
 *   contactName?, contactEmail?, contactPhone?, clientName? (existing client is matched by name, else created),
 *   submissionDeadline?: "YYYY-MM-DD" }
 * Refuses a duplicate title so a tender isn't created twice.
 */
export async function POST(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return badRequest("Send JSON");
  }
  const str = (k: string) => (typeof b[k] === "string" && (b[k] as string).trim() ? (b[k] as string).trim() : null);
  const title = str("title");
  if (!title) return badRequest("title is required");
  const dup = await prisma.project.findFirst({ where: { title: { equals: title, mode: "insensitive" } }, select: { id: true } });
  if (dup) return NextResponse.json({ error: "A tender with this title already exists", target: `crm:${dup.id}` }, { status: 409 });

  let clientId: string | null = null;
  const clientName = str("clientName");
  if (clientName) {
    const existing = await prisma.client.findFirst({ where: { name: { equals: clientName, mode: "insensitive" } }, select: { id: true } });
    clientId = existing?.id ?? (await prisma.client.create({ data: { name: clientName } })).id;
  }
  const deadline = str("submissionDeadline");
  const project = await prisma.project.create({
    data: {
      title,
      reference: str("reference"),
      location: str("location"),
      description: str("description"),
      value: typeof b.value === "number" ? b.value : null,
      contactName: str("contactName"),
      contactEmail: str("contactEmail"),
      contactPhone1: str("contactPhone"),
      submissionDeadline: deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? new Date(`${deadline}T00:00:00+04:00`) : null,
      stage: b.stage === "REVIEWING" ? "REVIEWING" : "LEAD",
      clientId,
      ownerId: actor.ownerId,
    },
  });
  await prisma.activity.create({
    data: { projectId: project.id, userId: actor.userId, type: "CREATED", message: `Tender created by ${actor.name}` },
  });
  await syncProjectDates(project.id);
  void createCrmProjectDriveTemplate(project.title, DOC_CATEGORIES.map((c) => DOC_CATEGORY_LABELS[c]));
  await prisma.crmCommercialSection.createMany({
    data: DEFAULT_CRM_COMMERCIAL_SECTIONS.map((s, i) => ({ ...s, projectId: project.id, sortOrder: i })),
  });
  void createCrmCommercialDriveTemplate(project.title, DEFAULT_CRM_COMMERCIAL_SECTIONS.map((s) => s.name));
  await notifyAll("CRM", { title: `New tender — ${project.title}`, link: `/projects/${project.id}` }, actor.userId);
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  return NextResponse.json({ ok: true, target: `crm:${project.id}`, id: project.id, link: `/projects/${project.id}` }, { status: 201 });
}
