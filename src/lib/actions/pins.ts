"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/** Star / unstar a tender file so it shows in the project's Key Docs card. */
export async function setDocumentPinned(projectId: string, documentId: string, pinned: boolean) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await prisma.document.updateMany({ where: { id: documentId, projectId }, data: { pinned } });
  revalidatePath(`/projects/${projectId}`);
}

/** Star / unstar a PM project file so it shows in the project's Key Docs card. */
export async function setPmDocumentPinned(pmProjectId: string, documentId: string, pinned: boolean) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await prisma.pmDocument.updateMany({ where: { id: documentId, pmProjectId }, data: { pinned } });
  revalidatePath(`/pm/projects/${pmProjectId}`);
}
