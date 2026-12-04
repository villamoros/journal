import { createHash } from "node:crypto";
import { z } from "zod";

const eventSchema = z
  .object({
    operation: z.string().optional(),
    stage: z.string().optional(),
    model: z
      .object({
        apiId: z.string().optional(),
      })
      .passthrough()
      .optional(),
    data: z
      .object({
        id: z.string().optional(),
        editionId: z.string().optional(),
        contentId: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export function updatesPublicEditorial(metadata: HygraphEventMetadata["metadata"]) {
  const operation = metadata.operation?.toUpperCase();
  return operation === "PUBLISH" || operation === "UNPUBLISH" ||
    (metadata.stage?.toUpperCase() === "PUBLISHED" && (operation === "UPDATE" || operation === "DELETE"));
}

export type HygraphEventMetadata = {
  idempotencyKey: string;
  eventType: string;
  metadata: {
    operation?: string;
    stage?: string;
    modelApiId?: string;
    hygraphId?: string;
    editionId?: string;
    contentId?: string;
  };
};

export function parseHygraphEvent(rawBody: string, signatureHeader: string): HygraphEventMetadata {
  const event = eventSchema.parse(JSON.parse(rawBody));
  const eventType = [event.model?.apiId, event.operation].filter(Boolean).join(".") || "unknown";

  return {
    idempotencyKey: createHash("sha256")
      .update(signatureHeader)
      .update("\0")
      .update(rawBody)
      .digest("hex"),
    eventType,
    metadata: {
      operation: event.operation,
      stage: event.stage,
      modelApiId: event.model?.apiId,
      hygraphId: event.data?.id,
      editionId: event.data?.editionId,
      contentId: event.data?.contentId,
    },
  };
}
