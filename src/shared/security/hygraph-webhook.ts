import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_TOLERANCE_MS = 5 * 60 * 1_000;

type SignatureParts = {
  signature: string;
  environmentName: string;
  timestamp: number;
};

export type VerifyHygraphWebhookInput = {
  rawBody: string;
  signatureHeader: string | null;
  secret: string;
  now?: number;
  toleranceMs?: number;
};

export function parseHygraphSignature(header: string): SignatureParts | null {
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [key, ...value] = part.trim().split("=");
      return [key, value.join("=")];
    }),
  );

  const timestamp = Number(parts.t);
  if (!parts.sign || !parts.env || !Number.isFinite(timestamp)) {
    return null;
  }

  return {
    signature: parts.sign,
    environmentName: parts.env,
    timestamp,
  };
}

export function createHygraphSignature(
  rawBody: string,
  environmentName: string,
  timestamp: number,
  secret: string,
): string {
  const payload = JSON.stringify({
    Body: rawBody,
    EnvironmentName: environmentName,
    TimeStamp: timestamp,
  });

  return createHmac("sha256", secret).update(payload).digest("base64");
}

export function verifyHygraphWebhookSignature(input: VerifyHygraphWebhookInput): boolean {
  if (!input.signatureHeader || input.secret.length === 0) {
    return false;
  }

  const parsed = parseHygraphSignature(input.signatureHeader);
  if (!parsed) {
    return false;
  }

  const now = input.now ?? Date.now();
  const toleranceMs = input.toleranceMs ?? DEFAULT_TOLERANCE_MS;
  if (Math.abs(now - parsed.timestamp) > toleranceMs) {
    return false;
  }

  const expected = createHygraphSignature(
    input.rawBody,
    parsed.environmentName,
    parsed.timestamp,
    input.secret,
  );
  const actualBuffer = Buffer.from(parsed.signature, "base64");
  const expectedBuffer = Buffer.from(expected, "base64");

  return (
    actualBuffer.length === expectedBuffer.length &&
    timingSafeEqual(actualBuffer, expectedBuffer)
  );
}
