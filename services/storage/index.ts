import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";

const URL_PREFIX = "/api/files";

// On Railway, mount a volume at STORAGE_DIR so files survive redeploys.
function storageRoot() {
  return path.resolve(process.env.STORAGE_DIR || path.join(process.cwd(), "storage"));
}

export async function saveFile(directory: string, filename: string, data: Buffer) {
  const absoluteDir = path.join(storageRoot(), directory);
  await mkdir(absoluteDir, { recursive: true });
  await writeFile(path.join(absoluteDir, filename), data);
  return `${URL_PREFIX}/${directory}/${filename}`;
}

// Returns null for anything that resolves outside the storage root (path traversal).
export async function readStoredFile(segments: string[]) {
  const root = storageRoot();
  const absolute = path.resolve(root, ...segments);
  if (!absolute.startsWith(root + path.sep)) return null;
  try {
    return await readFile(absolute);
  } catch {
    return null;
  }
}

// Returns the bytes for a URL produced by saveFile, or null for any other URL.
export async function readStoredFileByUrl(url: string) {
  if (!url.startsWith(`${URL_PREFIX}/`)) return null;
  return readStoredFile(url.slice(URL_PREFIX.length + 1).split("/"));
}

// Best effort: used to drop a render that was abandoned before anything referenced it.
export async function deleteStoredFileByUrl(url: string) {
  if (!url.startsWith(`${URL_PREFIX}/`)) return;
  const root = storageRoot();
  const absolute = path.resolve(root, ...url.slice(URL_PREFIX.length + 1).split("/"));
  if (!absolute.startsWith(root + path.sep)) return;
  await unlink(absolute).catch(() => undefined);
}
