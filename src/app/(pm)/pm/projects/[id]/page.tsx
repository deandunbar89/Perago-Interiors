import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getTaskViewer, taskVisibility } from "@/lib/task-access";
import { canSeePricing } from "@/lib/pricing-access";
import { isRestrictedSection } from "@/lib/constants";
import PmProjectHeader from "./pm-project-header";
import Tabs from "./tabs";

export default async function PmProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getTaskViewer();

  const [project, clients, allVendors] = await Promise.all([
    prisma.pmProject.findUnique({
      where: { id },
      include: {
        client: { include: { contacts: true } },
        linkedTender: true,
        scheduleItems: { orderBy: { sortOrder: "asc" } },
        subtasks: { where: taskVisibility(viewer), orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }] },
        notes: { orderBy: { createdAt: "desc" }, include: { author: true } },
        pmDocuments: { include: { uploadedBy: true }, orderBy: { createdAt: "desc" } },
        docSubsections: { orderBy: { sortOrder: "asc" } },
        snags: {
          orderBy: { createdAt: "desc" },
          include: { openPhoto: true, closedPhoto: true, vendor: true },
        },
        vendors: {
          orderBy: { createdAt: "asc" },
          include: { vendor: true, documents: true },
        },
        reportEntries: {
          orderBy: { periodStart: "desc" },
          include: { createdBy: true },
        },
        orders: {
          orderBy: { createdAt: "desc" },
          include: { vendor: true, document: true },
        },
        payments: {
          orderBy: { paidDate: "desc" },
          include: { vendor: true, order: true, document: true },
        },
      },
    }),
    prisma.client.findMany({ orderBy: { name: "asc" } }),
    prisma.vendor.findMany({ orderBy: { name: "asc" } }),
  ]);

  if (!project) notFound();

  // Priced sections (Priced BOQ, Cost Comparison) are hidden from anyone without "Can see pricing".
  if (!(await canSeePricing())) {
    const hidden = new Set(project.docSubsections.filter((s) => isRestrictedSection(s.name)).map((s) => s.id));
    project.docSubsections = project.docSubsections.filter((s) => !hidden.has(s.id));
    project.pmDocuments = project.pmDocuments.filter((d) => !d.subsectionId || !hidden.has(d.subsectionId));
  }

  return (
    <div className="p-8">
      <PmProjectHeader project={project} />
      <Tabs project={project} clients={clients} allVendors={allVendors} />
    </div>
  );
}
