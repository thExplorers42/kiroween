import { NextResponse } from "next/server";

// Fallback when the service worker is not controlling the page yet.
// The worker normally intercepts this POST and keeps the chat on the device.
function go(req: Request, path: string) {
  return NextResponse.redirect(new URL(path, req.url), 303);
}

export function GET(req: Request) {
  return go(req, "/build");
}

export function POST(req: Request) {
  return go(req, "/build?shared=missed");
}
