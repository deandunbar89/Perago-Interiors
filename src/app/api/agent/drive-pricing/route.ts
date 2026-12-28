import { NextResponse } from "next/server";
import { isResponse, requireAgent } from "@/lib/agent-auth";
import { RESTRICTED_SECTION_NAMES } from "@/lib/constants";
import { moveRestrictedDriveFiles, syncPricingDriveAccess, PRICING_ROOT } from "@/lib/google-drive";
import { pricingEmails } from "@/lib/pricing-access";

export const dynamic = "force-dynamic";

/** POST /api/agent/drive-pricing — moves priced files already in the shared Drive tree into the
 * restricted pricing folder, then shares that folder with exactly the people who can see pricing.
 * Safe to run more than once. */
export async function POST(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  try {
    const moved = await moveRestrictedDriveFiles(RESTRICTED_SECTION_NAMES);
    const access = await syncPricingDriveAccess(await pricingEmails());
    return NextResponse.json({ folder: PRICING_ROOT, ...moved, ...access });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
