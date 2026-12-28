import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/** Whether the signed-in user may see priced documents (Priced BOQ, Cost Comparison).
 * Admins always can; members only when "Can see pricing" is switched on in Settings.
 * Read fresh on every request so a change takes effect immediately. */
export async function canSeePricing(): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) return false;
  if (session.user.role === "ADMIN") return true;
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { canSeePricing: true } });
  return user?.canSeePricing ?? false;
}
