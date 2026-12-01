import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/es/mi-espacio(.*)",
  "/en/my-space(.*)",
]);

export default clerkMiddleware(async (auth, request) => {
  if (!isProtectedRoute(request) || (await auth()).userId) return;
  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("redirect_url", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(signIn);
});

export const config = {
  matcher: [
    "/((?!api/health(?:/live)?/?$|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/api/((?!health(?:/live)?/?$).*)",
    "/trpc(.*)",
  ],
};
