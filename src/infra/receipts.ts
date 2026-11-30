import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AtsProvider, NormalizedJob, ReceiptRef } from "../domain/types.js";

/**
 * Computes the SHA-256 hash of the raw HTTP response and writes a slim,
 * auditable receipt JSON (stripping multi-KB HTML descriptions so 100+
 * companies deploy cleanly while preserving every auditable field and hash).
 */
export function saveSlimReceipt(params: {
  rootDir: string;
  provider: AtsProvider;
  slug: string;
  sourceUrl: string;
  fetchedAt: string;
  rawText: string;
  jobs: readonly NormalizedJob[];
}): ReceiptRef {
  const dir = join(params.rootDir, "data", "receipts");
  mkdirSync(dir, { recursive: true });
  const fileName = `${params.provider}-${params.slug}.json`;
  const fullPath = join(dir, fileName);

  const rawBuf = Buffer.from(params.rawText, "utf8");
  const sha256 = createHash("sha256").update(rawBuf).digest("hex");

  const slimPayload = {
    provider: params.provider,
    slug: params.slug,
    sourceUrl: params.sourceUrl,
    fetchedAt: params.fetchedAt,
    rawSha256: sha256,
    rawByteLength: rawBuf.byteLength,
    jobCount: params.jobs.length,
    jobs: params.jobs.map((j) => ({
      id: j.id,
      req: j.requisitionId,
      title: j.title,
      url: j.url,
      location: j.location,
      isUs: j.isUs,
      firstPublishedAt: j.firstPublishedAt,
      updatedAt: j.updatedAt,
      ageDays: j.ageDays,
      repostDeltaDays: j.repostDeltaDays,
      salary: j.salary,
      isListed: j.isListed,
      aiPledgeText: j.aiPledgeText,
    })),
  };

  const slimBuf = Buffer.from(JSON.stringify(slimPayload), "utf8");
  writeFileSync(fullPath, slimBuf);

  return {
    provider: params.provider,
    slug: params.slug,
    sourceUrl: params.sourceUrl,
    fetchedAt: params.fetchedAt,
    sha256,
    byteLength: slimBuf.byteLength,
    relPath: `receipts/${fileName}`,
  };
}
