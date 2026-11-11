"use client";

import { useEffect } from "react";
import { isEnvConfigErrorMessage } from "@/lib/env";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const envError = isEnvConfigErrorMessage(error.message);
  const isDev = process.env.NODE_ENV !== "production";

  useEffect(() => {
    console.error("[app-error]", error.name, error.message, error.digest ?? "");
  }, [error]);

  return (
    <main className="flex h-dvh items-center justify-center overflow-y-auto bg-[#f4f6f8] p-6">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white px-8 py-9 shadow-sm">
        <p className="text-[28px] font-semibold leading-none tracking-tight text-brand-800">Weatherpro</p>
        <h1 className="mt-6 text-xl font-semibold text-slate-800">The app could not load</h1>
        {envError ? (
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {isDev
              ? "A required environment variable is missing or invalid. Check .env.local in the project root, then restart npm run dev. Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and server-only SUPABASE_SERVICE_ROLE_KEY."
              : "If this is the live Vercel site, confirm Environment Variables are set for Production and Preview, then Redeploy. Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY."}
          </p>
        ) : (
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Something went wrong while loading this page. This is not a missing-environment-variables issue.
            {isDev
              ? " Check the terminal running npm run dev and the browser console for the actual error. If it keeps happening, stop every other Next.js process and restart a single server."
              : " Try again. If it keeps happening, restart the app."}
          </p>
        )}
        {isDev && error.message ? (
          <pre className="mt-4 overflow-auto rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700">
            {error.message}
          </pre>
        ) : null}
        {error.digest ? <p className="mt-3 text-xs text-slate-400">Digest {error.digest}</p> : null}
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
