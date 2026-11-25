export function isOwner(userId: string | null, ownerUserId: string): boolean {
  return userId !== null && ownerUserId.length > 0 && userId === ownerUserId;
}
