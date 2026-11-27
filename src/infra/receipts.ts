import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AtsProvider, ReceiptRef } from "../domain/types.js";

export function saveReceipt(params: {
  rootDir: string;
  provider: AtsProvider;
  slug: string;
  sourceUrl: string;
  fetchedAt: string;
  rawText: string;
}): ReceiptRef {
  const dir = join(params.rootDir, "data", "receipts");
  mkdirSync(dir, { recursive: true });
  const fileName = `${params.provider}-${params.slug}.json`;
  const fullPath = join(dir, fileName);
  const buf = Buffer.from(params.rawText, "utf8");
  const sha256 = createHash("sha256").update(buf).digest("hex");
  writeFileSync(fullPath, buf);

  return {
    provider: params.provider,
    slug: params.slug,
    sourceUrl: params.sourceUrl,
    fetchedAt: params.fetchedAt,
    sha256,
    byteLength: buf.byteLength,
    relPath: `receipts/${fileName}`,
  };
}
