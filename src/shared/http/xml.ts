export function xml(value: string) {
  // XML 1.0 allows tabs, newlines and carriage returns among the low controls.
  return Array.from(value).filter((character) => {
    const code = character.codePointAt(0)!;
    return code === 9 || code === 10 || code === 13 ||
      (code >= 32 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || code >= 0x10000;
  }).join("").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function xmlUnavailable() {
  return new Response(null, { status: 503, headers: { "cache-control": "no-store", "retry-after": "60" } });
}
