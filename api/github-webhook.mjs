import crypto from "node:crypto";
import {
  getLastWebhookEvent,
  invalidateGithubSyncCache,
  syncGithubRepositories
} from "../lib/github-sync.mjs";

const SUPPORTED_EVENTS = new Set(["ping", "repository", "push", "release", "meta"]);
const REPO_SYNC_ACTIONS = new Set([
  "created",
  "deleted",
  "edited",
  "publicized",
  "privatized",
  "archived",
  "unarchived",
  "renamed",
  "transferred"
]);

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0"
    }
  });
}

function verifyGithubSignature(rawBody, signatureHeader, secret) {
  const normalized = String(signatureHeader || "").trim().toLowerCase();
  if (!/^sha256=[0-9a-f]{64}$/.test(normalized)) {
    return false;
  }
  const expected =
    "sha256=" + crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

  const providedBuf = Buffer.from(normalized, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function triggerDeployHookIfConfigured(eventSummary) {
  const hookUrl = String(process.env.VERCEL_DEPLOY_HOOK_URL || "").trim();
  if (!hookUrl) return { triggered: false };

  try {
    const parsed = new URL(hookUrl);
    if (parsed.protocol !== "https:") {
      return { triggered: false, reason: "Deploy hook must use https." };
    }

    const res = await fetch(parsed.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "github-webhook", ...eventSummary })
    });
    return { triggered: res.ok, status: res.status };
  } catch (error) {
    console.error("[api/github-webhook] Deploy hook failed:", error);
    return { triggered: false, reason: error.message };
  }
}

export async function GET() {
  return jsonResponse({
    ok: true,
    endpoint: "github-webhook",
    configured: Boolean(String(process.env.GITHUB_WEBHOOK_SECRET || "").trim()),
    lastWebhookEvent: getLastWebhookEvent()
  });
}

export async function POST(request) {
  try {
    const secret = String(process.env.GITHUB_WEBHOOK_SECRET || "").trim();
    if (!secret) {
      return jsonResponse(
        {
          ok: false,
          error: "GITHUB_WEBHOOK_SECRET environment variable is not configured on the server."
        },
        503
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256") || "";

    if (!verifyGithubSignature(rawBody, signature, secret)) {
      return jsonResponse(
        { ok: false, error: "Invalid GitHub webhook signature." },
        401
      );
    }

    const event = (request.headers.get("x-github-event") || "").toLowerCase();
    const deliveryId = request.headers.get("x-github-delivery") || null;

    if (!SUPPORTED_EVENTS.has(event)) {
      return jsonResponse({ ok: true, ignored: true, event, deliveryId });
    }

    let payload = {};
    try {
      payload = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return jsonResponse({ ok: false, error: "Malformed JSON payload." }, 400);
    }

    if (event === "ping") {
      console.info("[api/github-webhook] Verified ping delivery:", deliveryId);
      return jsonResponse({
        ok: true,
        event: "ping",
        deliveryId,
        zen: payload.zen || "GitHub webhook verified."
      });
    }

    const action = payload.action || null;
    const repoName = payload.repository?.name || null;

    if (event === "repository" && action && !REPO_SYNC_ACTIONS.has(action)) {
      return jsonResponse({ ok: true, ignored: true, event, action, repoName });
    }

    const eventSummary = { event, action, repoName, deliveryId };
    invalidateGithubSyncCache(eventSummary);

    let repoCount = null;
    try {
      const refreshed = await syncGithubRepositories({ forceRefresh: true });
      repoCount = refreshed.repos?.length ?? null;
    } catch (syncError) {
      console.error("[api/github-webhook] Post-webhook refresh failed:", syncError);
    }

    const deployHook = await triggerDeployHookIfConfigured(eventSummary);
    console.info("[api/github-webhook] Processed event:", {
      ...eventSummary,
      repoCount,
      deployHookTriggered: Boolean(deployHook?.triggered)
    });

    return jsonResponse({
      ok: true,
      synced: true,
      ...eventSummary,
      repoCount,
      deployHook
    });
  } catch (error) {
    console.error("[api/github-webhook] Unexpected error:", error);
    return jsonResponse({ ok: false, error: "Webhook processing failed." }, 500);
  }
}
