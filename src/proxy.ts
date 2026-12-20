import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextProxy } from "next/server";
import { clerkConfigured } from "./server/config";

const proxy: NextProxy = clerkConfigured() ? clerkMiddleware() : () => NextResponse.next();

export default proxy;

export const config = {
  matcher: ["/", "/api/:path*", "/__clerk/:path*"],
};
