import { syncGithubRepositories } from "../lib/github-sync.mjs";

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const refreshParam = url.searchParams.get("refresh");
    const forceRefresh = refreshParam === "1" || refreshParam === "true";
    const username = url.searchParams.get("username") || undefined;

    const payload = await syncGithubRepositories({
      username,
      forceRefresh
    });

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": forceRefresh
        ? "no-store, max-age=0"
        : "public, s-maxage=45, stale-while-revalidate=90"
    };

    return new Response(JSON.stringify(payload), { status: 200, headers });
  } catch (error) {
    console.error("[api/github-repos] Sync failed:", error);
    const status = error?.status === 403 || error?.status === 429 ? 429 : error?.status === 400 ? 400 : 502;

    return new Response(
      JSON.stringify({
        ok: false,
        error: error?.message || "Unable to synchronize GitHub repositories.",
        rateLimit: error?.rateLimit || null
      }),
      {
        status,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store, max-age=0"
        }
      }
    );
  }
}
