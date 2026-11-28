/**
 * Proxy to the FastAPI backend.
 * The browser calls /api/<path>; this handler forwards to `${API_URL}/<path>`.
 * API_URL is read at request time, so the same build works locally and in Docker.
 */
import type { NextRequest } from "next/server";

const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const target = `${API_URL}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;

  const init: RequestInit = {
    method: req.method,
    headers: { "content-type": req.headers.get("content-type") ?? "application/json" },
    cache: "no-store",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.text();
  }

  try {
    const res = await fetch(target, { ...init, signal: req.signal });
    // Pass the body through as a stream (needed for the assistant's streamed answers)
    return new Response(res.body, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
        "x-accel-buffering": "no",
      },
    });
  } catch {
    return Response.json(
      { detail: `Backend unreachable at ${API_URL}. Is the FastAPI server running?` },
      { status: 502 },
    );
  }
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
