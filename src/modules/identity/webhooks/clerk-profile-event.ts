import { z } from "zod";

const profileDataSchema = z.object({
  id: z.string().min(1),
  first_name: z.string().nullable().optional(),
  last_name: z.string().nullable().optional(),
  username: z.string().nullable().optional(),
  image_url: z.url().nullable().optional(),
  updated_at: z.number().int().nonnegative().optional(),
});

const deletionDataSchema = z.object({
  id: z.string().min(1),
});

const eventSchema = z.object({
  type: z.string(),
  timestamp: z.number().int().nonnegative(),
  data: z.unknown(),
});

export type ClerkProfileCommand = {
  eventId: string;
  eventType: "user.created" | "user.updated" | "user.deleted";
  eventTimestampMs: number;
  clerkUserId: string;
  profileId: string;
  displayName: string | null;
  avatarUrl: string | null;
  sourceUpdatedAtMs: number | null;
  deleted: boolean;
};

export function buildClerkProfileCommand(
  rawEvent: unknown,
  eventId: string,
  profileId: string,
): ClerkProfileCommand | null {
  const event = eventSchema.parse(rawEvent);
  if (
    event.type !== "user.created" &&
    event.type !== "user.updated" &&
    event.type !== "user.deleted"
  ) {
    return null;
  }

  if (event.type === "user.deleted") {
    const data = deletionDataSchema.parse(event.data);
    return {
      eventId,
      eventType: event.type,
      eventTimestampMs: event.timestamp,
      clerkUserId: data.id,
      profileId,
      displayName: null,
      avatarUrl: null,
      sourceUpdatedAtMs: null,
      deleted: true,
    };
  }

  const data = profileDataSchema.parse(event.data);
  const fullName = [data.first_name, data.last_name].filter(Boolean).join(" ").trim();

  return {
    eventId,
    eventType: event.type,
    eventTimestampMs: event.timestamp,
    clerkUserId: data.id,
    profileId,
    displayName: fullName || data.username || null,
    avatarUrl: data.image_url ?? null,
    sourceUpdatedAtMs: data.updated_at ?? event.timestamp,
    deleted: false,
  };
}
