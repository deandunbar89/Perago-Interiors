import { google } from "googleapis";
import { Readable } from "stream";

import { isRestrictedSection } from "@/lib/constants";

const FOLDER_MIME = "application/vnd.google-apps.folder";
const MAIN_ROOT = "Perago Interiors";
/** Priced sections (Priced BOQ, Cost Comparison) are mirrored here instead of under MAIN_ROOT,
 * so this folder can be shared only with the people who can see pricing. */
export const PRICING_ROOT = "Perago Interiors - Pricing (restricted)";

/** Top-level Drive folder for a mirrored path: priced sections go to the restricted folder. */
function rootFor(pathSegments: string[]) {
  return isRestrictedSection(pathSegments[pathSegments.length - 1]) ? PRICING_ROOT : MAIN_ROOT;
}

function getDriveClient() {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;

  const auth = new google.auth.OAuth2(clientId, clientSecret);
  auth.setCredentials({ refresh_token: refreshToken });
  return google.drive({ version: "v3", auth });
}

/** Escapes a name for safe use inside a Drive API `q` string literal. */
function escapeForQuery(name: string) {
  return name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function findOrCreateFolder(
  drive: ReturnType<typeof getDriveClient> & object,
  name: string,
  parentId: string
) {
  const safeName = escapeForQuery(name);
  const existing = await drive.files.list({
    q: `name='${safeName}' and '${parentId}' in parents and mimeType='${FOLDER_MIME}' and trashed=false`,
    fields: "files(id)",
    spaces: "drive",
  });
  const found = existing.data.files?.[0];
  if (found?.id) return found.id;

  const created = await drive.files.create({
    requestBody: { name, mimeType: FOLDER_MIME, parents: [parentId] },
    fields: "id",
  });
  if (!created.data.id) throw new Error("Drive did not return a folder id");
  return created.data.id;
}

async function resolveFolderPath(
  drive: ReturnType<typeof getDriveClient> & object,
  segments: string[]
) {
  let parentId = "root";
  for (const segment of segments) {
    parentId = await findOrCreateFolder(drive, segment, parentId);
  }
  return parentId;
}

/**
 * Creates the full PM project folder template in Drive up front — every category and
 * section, whether or not anything's been uploaded yet — so the structure is ready to
 * browse immediately rather than growing one folder at a time as files land.
 */
export async function createPmProjectDriveTemplate(
  projectTitle: string,
  subsections: { category: string; alsoInCategory?: string | null; name: string }[]
) {
  try {
    const drive = getDriveClient();
    if (!drive) return;

    const projectFolderId = await resolveFolderPath(drive, ["Perago Interiors", "PM Projects", projectTitle]);
    const categoryFolders = new Map<string, string>();

    async function categoryFolderId(category: string) {
      const cached = categoryFolders.get(category);
      if (cached) return cached;
      const id = await findOrCreateFolder(drive!, category, projectFolderId);
      categoryFolders.set(category, id);
      return id;
    }

    for (const sub of subsections) {
      if (isRestrictedSection(sub.name)) {
        await resolveFolderPath(drive, [PRICING_ROOT, "PM Projects", projectTitle, sub.category, sub.name]);
        continue;
      }
      await findOrCreateFolder(drive, sub.name, await categoryFolderId(sub.category));
      if (sub.alsoInCategory) {
        await findOrCreateFolder(drive, sub.name, await categoryFolderId(sub.alsoInCategory));
      }
    }
  } catch (err) {
    console.error("Drive PM template failed:", err);
  }
}

/** Same idea as createPmProjectDriveTemplate, for the flatter CRM project/category structure. */
export async function createCrmProjectDriveTemplate(projectTitle: string, categories: string[]) {
  try {
    const drive = getDriveClient();
    if (!drive) return;

    const projectFolderId = await resolveFolderPath(drive, ["Perago Interiors", "CRM Projects", projectTitle]);
    for (const category of categories) {
      await findOrCreateFolder(drive, category, projectFolderId);
    }
  } catch (err) {
    console.error("Drive CRM template failed:", err);
  }
}

/** Creates Perago Interiors/CRM Projects/<project>/Commercial/<section> for each commercial section. */
export async function createCrmCommercialDriveTemplate(projectTitle: string, sectionNames: string[]) {
  try {
    const drive = getDriveClient();
    if (!drive) return;

    const commercialFolderId = await resolveFolderPath(drive, [
      "Perago Interiors",
      "CRM Projects",
      projectTitle,
      "Commercial",
    ]);
    for (const name of sectionNames) {
      if (isRestrictedSection(name)) {
        await resolveFolderPath(drive, [PRICING_ROOT, "CRM Projects", projectTitle, "Commercial", name]);
        continue;
      }
      await findOrCreateFolder(drive, name, commercialFolderId);
    }
  } catch (err) {
    console.error("Drive CRM commercial template failed:", err);
  }
}

/**
 * Copies a file into Drive under Perago Interiors/<pathSegments...>, creating any
 * missing folders along the way. Never throws — a Drive outage should never break
 * the actual (local) upload it's backing up, so failures are logged and swallowed.
 */
export async function mirrorToDrive(
  pathSegments: string[],
  filename: string,
  mimeType: string,
  buffer: Buffer
) {
  try {
    const drive = getDriveClient();
    if (!drive) return;

    const folderId = await resolveFolderPath(drive, [rootFor(pathSegments), ...pathSegments]);

    await drive.files.create({
      requestBody: { name: filename, parents: [folderId] },
      media: { mimeType, body: Readable.from(buffer) },
      fields: "id",
    });
  } catch (err) {
    console.error("Drive mirror failed:", err);
  }
}

/**
 * Shares the restricted pricing folder with exactly these people (as editors) and removes
 * anyone else it was shared with. The Drive account that owns the folder always keeps access.
 */
export async function syncPricingDriveAccess(emails: string[]) {
  const drive = getDriveClient();
  if (!drive) return { shared: [] as string[], removed: [] as string[], skipped: "Drive not configured" };
  const rootId = await resolveFolderPath(drive, [PRICING_ROOT]);
  const wanted = new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean));

  const perms = await drive.permissions.list({ fileId: rootId, fields: "permissions(id,type,role,emailAddress)" });
  const current = perms.data.permissions ?? [];
  const shared: string[] = [];
  const removed: string[] = [];

  for (const p of current) {
    if (p.role === "owner" || !p.id) continue;
    const email = p.emailAddress?.toLowerCase();
    if (p.type !== "user" || !email || !wanted.has(email)) {
      await drive.permissions.delete({ fileId: rootId, permissionId: p.id });
      removed.push(email ?? `${p.type}:${p.role}`);
    }
  }
  const have = new Set(current.map((p) => p.emailAddress?.toLowerCase()).filter(Boolean));
  for (const email of wanted) {
    if (have.has(email)) continue;
    await drive.permissions.create({
      fileId: rootId,
      sendNotificationEmail: true,
      requestBody: { type: "user", role: "writer", emailAddress: email },
    });
    shared.push(email);
  }
  return { shared, removed };
}

/**
 * One-off clean-up: moves files already mirrored into priced section folders under the main
 * (shared) Perago Interiors tree across to the restricted pricing folder, keeping the same
 * <CRM|PM Projects>/<project>/<category>/<section> path. The emptied folders are left in place.
 */
export async function moveRestrictedDriveFiles(sectionNames: string[]) {
  const drive = getDriveClient();
  if (!drive) return { moved: [] as string[], skipped: "Drive not configured" };
  const moved: string[] = [];
  const nameOf = async (id: string) =>
    (await drive.files.get({ fileId: id, fields: "id,name,parents" })).data;

  for (const sectionName of sectionNames) {
    const folders = await drive.files.list({
      q: `name='${escapeForQuery(sectionName)}' and mimeType='${FOLDER_MIME}' and trashed=false`,
      fields: "files(id,name,parents)",
      spaces: "drive",
      pageSize: 1000,
    });
    for (const folder of folders.data.files ?? []) {
      // Walk up: section -> category -> project -> "CRM Projects"/"PM Projects" -> root.
      const chain: { id: string; name: string }[] = [];
      let parentId = folder.parents?.[0];
      while (parentId && chain.length < 5) {
        const meta = await nameOf(parentId);
        chain.push({ id: meta.id!, name: meta.name! });
        parentId = meta.parents?.[0];
      }
      // chain[0]=category, [1]=project, [2]=CRM/PM Projects, [3]=root folder
      if (chain.length < 4 || chain[3].name !== MAIN_ROOT) continue;
      const targetId = await resolveFolderPath(drive, [
        PRICING_ROOT,
        chain[2].name,
        chain[1].name,
        chain[0].name,
        sectionName,
      ]);
      const children = await drive.files.list({
        q: `'${folder.id}' in parents and trashed=false`,
        fields: "files(id,name)",
        spaces: "drive",
        pageSize: 1000,
      });
      for (const f of children.data.files ?? []) {
        await drive.files.update({ fileId: f.id!, addParents: targetId, removeParents: folder.id!, fields: "id" });
        moved.push(`${chain[1].name} / ${sectionName} / ${f.name}`);
      }
    }
  }
  return { moved };
}
