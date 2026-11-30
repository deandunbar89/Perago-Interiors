import { prisma } from "@/lib/prisma";
import { deleteUploadedFile, saveUploadedFile } from "@/lib/storage";

export const PHOTO_FOLDER = "recruitment-photos";
const MAX_PHOTO = 5 * 1024 * 1024;

/** Saves a candidate's profile photo, replacing any earlier one. */
export async function setCandidatePhoto(candidateId: string, file: File): Promise<{ error?: string }> {
  if (!file.type.startsWith("image/")) return { error: "The photo must be an image (JPG or PNG)" };
  if (file.size > MAX_PHOTO) return { error: "The photo must be under 5MB" };
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId }, select: { photoStoredName: true } });
  if (!candidate) return { error: "Candidate not found" };
  const { storedName } = await saveUploadedFile(file, PHOTO_FOLDER);
  await prisma.candidate.update({ where: { id: candidateId }, data: { photoStoredName: storedName, photoMime: file.type } });
  if (candidate.photoStoredName) await deleteUploadedFile(PHOTO_FOLDER, candidate.photoStoredName);
  return {};
}

export async function clearCandidatePhoto(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId }, select: { photoStoredName: true } });
  if (!candidate?.photoStoredName) return;
  await prisma.candidate.update({ where: { id: candidateId }, data: { photoStoredName: null, photoMime: null } });
  await deleteUploadedFile(PHOTO_FOLDER, candidate.photoStoredName);
}

