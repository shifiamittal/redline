/**
 * Writes the container old Office files are kept in, and puts a Word file inside
 * one locked with a password, as Word does. Follows MS-CFB and MS-OFFCRYPTO
 * ("standard encryption").
 */
import { createCipheriv, createHash } from "node:crypto";

const SECTOR = 512;
const SMALL_SECTOR = 64;
/** Streams shorter than this are kept together in small sectors. */
const SMALL_STREAM = 4096;
const END = 0xfffffffe;
const FREE = 0xffffffff;

export function makeOle(streams: Record<string, Uint8Array>): Uint8Array<ArrayBuffer> {
  const sectors: Buffer[] = [];
  const next: number[] = [];
  const smallNext: number[] = [];
  const small: Buffer[] = [];

  function add(data: Uint8Array, size: number, into: Buffer[], chain: number[]): number {
    const first = into.length;
    const count = Math.ceil(data.length / size);
    for (let i = 0; i < count; i++) {
      const sector = Buffer.alloc(size);
      sector.set(data.subarray(i * size, (i + 1) * size));
      into.push(sector);
      chain.push(i === count - 1 ? END : first + i + 1);
    }
    return count ? first : END;
  }
  const numbers = (values: number[], length: number) => {
    const bytes = Buffer.alloc(Math.ceil(length / 128) * SECTOR, 0xff);
    values.forEach((value, i) => bytes.writeUInt32LE(value, i * 4));
    return bytes;
  };

  // Word looks streams up in a tree, ordered by the length of the name and then the name.
  const names = Object.keys(streams).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  const placed = names.map((name) => {
    const data = streams[name]!;
    const isSmall = data.length < SMALL_STREAM;
    return { name, size: data.length, start: isSmall ? add(data, SMALL_SECTOR, small, smallNext) : add(data, SECTOR, sectors, next) };
  });
  const smallData = Buffer.concat(small);
  const smallStart = add(smallData, SECTOR, sectors, next);
  const smallTableStart = add(numbers(smallNext, smallNext.length), SECTOR, sectors, next);

  const entry = (name: string, type: number, right: number, child: number, start: number, size: number) => {
    const bytes = Buffer.alloc(128);
    bytes.write(name, "utf16le");
    bytes.writeUInt16LE(name ? (name.length + 1) * 2 : 0, 64);
    bytes[66] = type;
    bytes[67] = 1;
    [FREE, right, child].forEach((value, i) => bytes.writeUInt32LE(value, 68 + i * 4));
    bytes.writeUInt32LE(start, 116);
    bytes.writeUInt32LE(size, 120);
    return bytes;
  };
  const directory = [
    entry("Root Entry", 5, FREE, placed.length ? 1 : FREE, smallStart, smallData.length),
    ...placed.map(({ name, start, size }, i) => entry(name, 2, i + 2 <= placed.length ? i + 2 : FREE, FREE, start, size)),
  ];
  while (directory.length % 4) directory.push(entry("", 0, FREE, FREE, 0, 0));
  const directoryStart = add(Buffer.concat(directory), SECTOR, sectors, next);

  const tableStart = sectors.length;
  if (tableStart + 1 > 128) throw new Error("This writer makes files of up to 64 KB.");
  next.push(0xfffffffd);
  sectors.push(numbers(next, 128));

  const header = Buffer.alloc(SECTOR);
  header.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  [0x3e, 3, 0xfffe, 9, 6].forEach((value, i) => header.writeUInt16LE(value, 24 + i * 2));
  [0, 1, directoryStart, 0, SMALL_STREAM, smallTableStart, smallNext.length ? Math.ceil(smallNext.length / 128) : 0, END, 0, tableStart]
    .forEach((value, i) => header.writeUInt32LE(value, 40 + i * 4));
  header.fill(0xff, 80);
  return Uint8Array.from(Buffer.concat([header, ...sectors]));
}

/** A .docx locked with a password, with a real key and a really encrypted file. */
export function lockDocx(docx: Uint8Array, password: string): Uint8Array<ArrayBuffer> {
  const sha1 = (...parts: Uint8Array[]) => createHash("sha1").update(Buffer.concat(parts)).digest();
  const number = (value: number) => {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32LE(value);
    return bytes;
  };
  const salt = Buffer.from("an invented salt");
  let hash = sha1(salt, Buffer.from(password, "utf16le"));
  for (let i = 0; i < 50_000; i++) hash = sha1(number(i), hash);
  hash = sha1(hash, number(0));
  const block = Buffer.alloc(64, 0x36);
  for (let i = 0; i < hash.length; i++) block[i]! ^= hash[i]!;
  const key = sha1(block).subarray(0, 16);
  const encrypt = (data: Uint8Array) => {
    const cipher = createCipheriv("aes-128-ecb", key, null).setAutoPadding(false);
    const whole = Buffer.alloc(Math.ceil(data.length / 16) * 16);
    whole.set(data);
    return Buffer.concat([cipher.update(whole), cipher.final()]);
  };

  const provider = Buffer.from("Microsoft Enhanced RSA and AES Cryptographic Provider\0", "utf16le");
  const header = Buffer.concat([...[0x24, 0, 0x660e, 0x8004, 128, 0x18, 0, 0].map(number), provider]);
  const verifier = Buffer.from("invented-checker");
  const info = Buffer.concat([
    Buffer.from([4, 0, 2, 0]), number(0x24), number(header.length), header,
    number(16), salt, encrypt(verifier), number(20), encrypt(sha1(verifier)),
  ]);
  const size = Buffer.alloc(8);
  size.writeBigUInt64LE(BigInt(docx.length));
  return makeOle({ EncryptionInfo: info, EncryptedPackage: Buffer.concat([size, encrypt(docx)]) });
}
