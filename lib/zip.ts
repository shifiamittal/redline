/**
 * Opens a zip that came from somebody else, such as a Word file. Nothing is
 * unpacked past a limit, whatever sizes the zip claims for itself.
 */

type Entry = { name: string; method: number; packed: Uint8Array };

/** Unpacked, the zip is bigger than the limit it was given. */
export class TooBigError extends Error {}

const MOST_ENTRIES = 10_000;

/** Every file in the zip that `wanted` picks, as text. Throws if the zip is damaged. */
export async function unzipText(
  bytes: Uint8Array<ArrayBuffer>,
  wanted: (name: string) => boolean,
  mostBytes: number,
): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  let left = mostBytes;
  for (const entry of listEntries(bytes)) {
    if (!wanted(entry.name)) continue;
    if (files.has(entry.name)) throw new Error("Two files in the zip have one name.");
    const unpacked = await unpack(entry, left);
    left -= unpacked.length;
    files.set(entry.name, decode(unpacked));
  }
  return files;
}

function listEntries(bytes: Uint8Array<ArrayBuffer>): Entry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The list of files is at the end, followed by a comment of up to 65,535 bytes.
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) {
    if (--end < bytes.length - 22 - 0xffff) end = -1;
  }
  if (end < 0) throw new Error("The zip has no list of files.");

  const count = view.getUint16(end + 10, true);
  if (count > MOST_ENTRIES) throw new TooBigError();
  let at = view.getUint32(end + 16, true);
  const entries: Entry[] = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error("The zip's list of files is damaged.");
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    if (view.getUint32(local, true) !== 0x04034b50) throw new Error("A file is missing from the zip.");
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + size > bytes.length) throw new Error("The zip is cut short.");
    entries.push({
      name: new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)),
      method: view.getUint16(at + 10, true),
      packed: bytes.subarray(start, start + size),
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

async function unpack({ method, packed }: Entry, mostBytes: number): Promise<Uint8Array> {
  if (method === 0) {
    if (packed.length > mostBytes) throw new TooBigError();
    return packed;
  }
  if (method !== 8) throw new Error("The zip is packed in a way Word doesn't use.");
  const reader = new Blob([packed as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    length += next.value.length;
    if (length > mostBytes) {
      void reader.cancel().catch(() => {});
      throw new TooBigError();
    }
    chunks.push(next.value);
  }
  const unpacked = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    unpacked.set(chunk, at);
    at += chunk.length;
  }
  return unpacked;
}

/** Strict, because a character that can't be read must not turn into a "�" in a quote. */
function decode(bytes: Uint8Array): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  return new TextDecoder(encoding, { fatal: true }).decode(bytes);
}

/** Packs files without compressing them. The checksums are left at 0, which mammoth doesn't look at. */
export function zipText(files: Map<string, string>): ArrayBuffer {
  const encoder = new TextEncoder();
  const body: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let offset = 0;
  for (const [path, text] of files) {
    const name = encoder.encode(path);
    const content = encoder.encode(text);
    const shared = [20, 0x0800, 0, 0, 0, 0, 0, content.length, content.length >>> 16, content.length, content.length >>> 16, name.length, 0];
    const local = record(0x04034b50, shared);
    list.push(record(0x02014b50, [20, ...shared, 0, 0, 0, 0, 0, offset, offset >>> 16]), name);
    body.push(local, name, content);
    offset += local.length + name.length + content.length;
  }
  const listLength = list.reduce((total, part) => total + part.length, 0);
  const end = record(0x06054b50, [0, 0, files.size, files.size, listLength, listLength >>> 16, offset, offset >>> 16, 0]);

  const zip = new Uint8Array(offset + listLength + end.length);
  let at = 0;
  for (const part of [...body, ...list, end]) {
    zip.set(part, at);
    at += part.length;
  }
  return zip.buffer;
}

/** A signature, then each number as two bytes, low byte first. */
function record(signature: number, fields: number[]): Uint8Array {
  const bytes = new Uint8Array(4 + fields.length * 2);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, signature, true);
  fields.forEach((field, i) => view.setUint16(4 + i * 2, field & 0xffff, true));
  return bytes;
}
