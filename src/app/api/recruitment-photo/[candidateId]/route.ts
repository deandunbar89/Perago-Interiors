import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { getAccess } from "@/lib/section-access";
import { uploadedFilePath } from "@/lib/storage";
import { PHOTO_FOLDER } from "@/lib/candidate-photo";

export async function GET(_req: Request, { params }: { params: Promise<{ candidateId: string }> }) {
  const access = await getAccess();
  if (!access.sections.includes("RECRUITMENT")) return new NextResponse("Unauthorized", { status: 401 });
  const { candidateId } = await params;
  const c = await prisma.candidate.findUnique({ where: { id: candidateId }, select: { photoStoredName: true, photoMime: true } });
  if (!c?.photoStoredName) return new NextResponse("Not found", { status: 404 });
  try {
    const buffer = await readFile(uploadedFilePath(PHOTO_FOLDER, c.photoStoredName));
    return new NextResponse(new Uint8Array(buffer), {
      headers: { "Content-Type": c.photoMime ?? "image/jpeg", "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return new NextResponse("File missing on disk", { status: 404 });
  }
}
