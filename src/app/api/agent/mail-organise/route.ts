import { NextResponse } from "next/server";
import { badRequest, isResponse, requireAgent } from "@/lib/agent-auth";
import { graphError, graphMail, mailConfigured } from "@/lib/agent-mail";
import { graphToken } from "@/lib/email";

export const dynamic = "force-dynamic";

// Dean asked (30 Nov 2026) for the coworkers to tidy his own mailbox into folders.
// This route is deliberately limited to reading, creating folders and moving mail:
// it can't send, reply, delete or change rules, and it only works on this one mailbox.
const MAILBOX = (process.env.MAILBOX_ORGANISE || "deandunbar@peragointeriors.ae").toLowerCase();
const GRAPH_PREFIX = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(MAILBOX)}/`;

type Folder = { id: string; displayName: string; parentFolderId: string; totalItemCount: number; unreadItemCount: number; childFolderCount: number };

async function folderTree(): Promise<(Folder & { path: string })[]> {
  const out: (Folder & { path: string })[] = [];
  async function walk(path: string, prefix: string) {
    let next: string | null = `${path}?$top=100&includeHiddenFolders=false`;
    while (next) {
      const res: Response = await graphMail(MAILBOX, "GET", next);
      if (!res.ok) throw new Error(await graphError(res, "Reading folders"));
      const data = (await res.json()) as { value: Folder[]; "@odata.nextLink"?: string };
      for (const f of data.value) {
        const p = prefix ? `${prefix}/${f.displayName}` : f.displayName;
        out.push({ ...f, path: p });
        if (f.childFolderCount > 0) await walk(`/mailFolders/${f.id}/childFolders`, p);
      }
      next = data["@odata.nextLink"] ? data["@odata.nextLink"].slice(GRAPH_PREFIX.length - 1) : null;
    }
  }
  await walk("/mailFolders", "");
  return out;
}

/**
 * GET ?action=folders                         → every folder with its path and counts
 * GET ?action=messages&folderId=<id>[&top=100][&next=<token>]
 *                                             → message headers (no bodies), oldest page first via next
 */
export async function GET(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  if (!mailConfigured()) return NextResponse.json({ error: "Microsoft 365 isn't set up in the app" }, { status: 503 });
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  if (action === "folders") {
    try {
      const folders = await folderTree();
      return NextResponse.json({
        mailbox: MAILBOX,
        folders: folders.map((f) => ({ id: f.id, path: f.path, parentId: f.parentFolderId, total: f.totalItemCount, unread: f.unreadItemCount })),
      });
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 502 });
    }
  }

  if (action === "messages") {
    const next = url.searchParams.get("next");
    let path: string;
    if (next) {
      if (!next.startsWith(GRAPH_PREFIX)) return badRequest("Bad next token");
      path = next.slice(GRAPH_PREFIX.length - 1);
    } else {
      const folderId = url.searchParams.get("folderId");
      if (!folderId) return badRequest("Give folderId");
      const top = Math.min(Math.max(Number(url.searchParams.get("top")) || 100, 1), 500);
      const params = new URLSearchParams({
        $top: String(top),
        $select: "id,subject,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,hasAttachments,isRead,conversationId,bodyPreview,categories",
        $orderby: "receivedDateTime desc",
      });
      path = `/mailFolders/${encodeURIComponent(folderId)}/messages?${params}`;
    }
    const res = await graphMail(MAILBOX, "GET", path);
    if (!res.ok) return NextResponse.json({ error: await graphError(res, "Reading messages") }, { status: 502 });
    const data = (await res.json()) as { value: Record<string, unknown>[]; "@odata.nextLink"?: string };
    type Addr = { emailAddress?: { name?: string; address?: string } };
    const who = (a?: Addr) => (a?.emailAddress ? `${a.emailAddress.name ?? ""} <${a.emailAddress.address ?? ""}>`.trim() : null);
    return NextResponse.json({
      messages: data.value.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        subject: m.subject,
        from: who(m.from as Addr),
        to: ((m.toRecipients as Addr[]) ?? []).map(who),
        cc: ((m.ccRecipients as Addr[]) ?? []).map(who),
        date: m.receivedDateTime ?? m.sentDateTime,
        preview: typeof m.bodyPreview === "string" ? m.bodyPreview.slice(0, 160) : "",
        hasAttachments: m.hasAttachments,
        categories: m.categories,
      })),
      next: data["@odata.nextLink"] ?? null,
    });
  }

  return badRequest("action must be folders or messages");
}

/**
 * POST { action: "createFolder", name, parentId? }   → creates a folder (under parentId, or at the top level)
 * POST { action: "move", messageIds: [...], destinationId } → moves up to 100 messages
 */
export async function POST(req: Request) {
  const actor = await requireAgent(req);
  if (isResponse(actor)) return actor;
  if (!mailConfigured()) return NextResponse.json({ error: "Microsoft 365 isn't set up in the app" }, { status: 503 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return badRequest("Send JSON");
  }

  if (body.action === "createFolder") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return badRequest("Give a folder name");
    const parent = typeof body.parentId === "string" && body.parentId ? `/mailFolders/${encodeURIComponent(body.parentId)}/childFolders` : "/mailFolders";
    const res = await graphMail(MAILBOX, "POST", parent, { displayName: name, isHidden: false });
    if (res.status === 409) {
      // Already exists: return the existing one.
      const list = await graphMail(MAILBOX, "GET", `${parent}?$filter=displayName eq '${name.replace(/'/g, "''")}'`);
      const data = (await list.json()) as { value: { id: string; displayName: string }[] };
      return NextResponse.json({ ok: true, existed: true, id: data.value[0]?.id ?? null, name });
    }
    if (!res.ok) return NextResponse.json({ error: await graphError(res, "Creating the folder") }, { status: 502 });
    const f = (await res.json()) as { id: string; displayName: string };
    return NextResponse.json({ ok: true, id: f.id, name: f.displayName });
  }

  if (body.action === "move") {
    const ids = Array.isArray(body.messageIds) ? body.messageIds.filter((x): x is string => typeof x === "string") : [];
    const dest = typeof body.destinationId === "string" ? body.destinationId : "";
    if (!ids.length || !dest) return badRequest("Give messageIds and destinationId");
    if (ids.length > 100) return badRequest("Move at most 100 messages per call");
    const token = await graphToken();
    const moved: string[] = [];
    const failed: { id: string; error: string }[] = [];
    // Graph $batch takes 20 requests at a time.
    for (let i = 0; i < ids.length; i += 20) {
      const chunk = ids.slice(i, i + 20);
      const res = await fetch("https://graph.microsoft.com/v1.0/$batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: chunk.map((id, n) => ({
            id: String(n),
            method: "POST",
            url: `/users/${encodeURIComponent(MAILBOX)}/messages/${encodeURIComponent(id)}/move`,
            headers: { "Content-Type": "application/json" },
            body: { destinationId: dest },
          })),
        }),
      });
      if (!res.ok) {
        chunk.forEach((id) => failed.push({ id, error: `batch ${res.status}` }));
        continue;
      }
      const data = (await res.json()) as { responses: { id: string; status: number; body?: { error?: { message?: string } } }[] };
      for (const r of data.responses) {
        const id = chunk[Number(r.id)];
        if (r.status >= 200 && r.status < 300) moved.push(id);
        else failed.push({ id, error: r.body?.error?.message ?? String(r.status) });
      }
    }
    return NextResponse.json({ ok: failed.length === 0, moved: moved.length, failed });
  }

  return badRequest("action must be createFolder or move");
}
