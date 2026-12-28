import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getTaskViewer, taskVisibility } from "@/lib/task-access";
import { canSeePricing } from "@/lib/pricing-access";
import { isRestrictedSection } from "@/lib/constants";
import ProjectHeader from "./project-header";
import ProjectTabs from "./tabs";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getTaskViewer();

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      client: { include: { contacts: true } },
      owner: true,
      documents: { where: { commercialSectionId: null }, orderBy: { createdAt: "desc" }, include: { uploadedBy: true } },
      commercialSections: {
        orderBy: { sortOrder: "asc" },
        include: { documents: { orderBy: { createdAt: "desc" }, include: { uploadedBy: true } } },
      },
      notes: { orderBy: { createdAt: "desc" }, include: { author: true } },
      emailLogs: { orderBy: { sentAt: "desc" }, include: { loggedBy: true } },
      activities: { orderBy: { createdAt: "desc" }, include: { user: true }, take: 20 },
      subtasks: { where: taskVisibility(viewer), orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }] },
      pmProject: true,
    },
  });

  if (!project) notFound();

  // Priced sections (Priced BOQ, Cost Comparison) are hidden from anyone without "Can see pricing".
  const pricing = await canSeePricing();
  if (!pricing) project.commercialSections = project.commercialSections.filter((s) => !isRestrictedSection(s.name));

  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="p-8">
      <ProjectHeader project={project} />
      <ProjectTabs project={project} clients={clients} />
    </div>
  );
}
