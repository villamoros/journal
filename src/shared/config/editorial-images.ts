export const editorialRemoteImages = { protocol: "https", hostname: "us-west-2.graphassets.com", port: "", pathname: "/*/*", search: "" } as const;

export function isOptimizableEditorialImage(source: string) {
  if (source.startsWith("/") && !source.startsWith("//") && !source.includes("\\")) return true;
  try {
    const url = new URL(source);
    return url.protocol === "https:" && url.hostname === editorialRemoteImages.hostname && !url.port &&
      !url.username && !url.password && !url.search && !url.hash && /^\/[^/]+\/[^/]+$/.test(url.pathname);
  } catch {
    return false;
  }
}
