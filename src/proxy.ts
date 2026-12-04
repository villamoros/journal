import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/es/mi-espacio(.*)",
  "/en/my-space(.*)",
]);

export default clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request) && !(await auth()).userId) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("redirect_url", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }
  const headers = new Headers(request.headers);
  headers.set("x-journal-locale", /^\/en(?:\/|$)/.test(request.nextUrl.pathname) ? "en" : "es");
  headers.set("x-journal-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
});

export const config = {
  matcher: [
    "/((?!api/(?:health(?:/live)?|jobs/editorial)/?$|sitemap\\.xml$|robots\\.txt$|(?:es|en)/rss\\.xml$|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/api/((?!(?:health(?:/live)?|jobs/editorial)/?$).*)",
    "/trpc(.*)",
  ],
};
