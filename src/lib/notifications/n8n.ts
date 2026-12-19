import crypto from "crypto";

export type N8nEventType =
  | "LEAD_ASSIGNED"
  | "FOLLOWUP_REMINDER"
  | "LEAD_CONVERTED"
  | "DAILY_OPERATIONS_SUMMARY";

export interface N8nWebhookResult {
  dispatched: boolean;
  configured: boolean;
  event: N8nEventType;
  statusCode?: number;
  reason?: string;
}

const EVENT_ENV_MAP: Record<N8nEventType, string> = {
  LEAD_ASSIGNED: "N8N_LEAD_ASSIGNED_WEBHOOK",
  FOLLOWUP_REMINDER: "N8N_FOLLOWUP_REMINDER_WEBHOOK",
  LEAD_CONVERTED: "N8N_LEAD_CONVERTED_WEBHOOK",
  DAILY_OPERATIONS_SUMMARY: "N8N_DAILY_SUMMARY_WEBHOOK",
};

function resolveWebhookUrl(event: N8nEventType): string | null {
  const specific = process.env[EVENT_ENV_MAP[event]];
  if (specific && specific.startsWith("http")) return specific;

  const base = process.env.N8N_WEBHOOK_BASE_URL;
  if (base && base.startsWith("http")) {
    const slug = event.toLowerCase().replace(/_/g, "-");
    return `${base.replace(/\/$/, "")}/${slug}`;
  }

  return null;
}

export function isN8nConfigured(): boolean {
  return Boolean(
    process.env.N8N_WEBHOOK_BASE_URL ||
      process.env.N8N_LEAD_ASSIGNED_WEBHOOK ||
      process.env.N8N_FOLLOWUP_REMINDER_WEBHOOK ||
      process.env.N8N_LEAD_CONVERTED_WEBHOOK ||
      process.env.N8N_DAILY_SUMMARY_WEBHOOK
  );
}

export async function dispatchN8nWebhook(
  event: N8nEventType,
  payload: Record<string, unknown>
): Promise<N8nWebhookResult> {
  const url = resolveWebhookUrl(event);
  if (!url) {
    return {
      dispatched: false,
      configured: false,
      event,
      reason: "n8n webhook URL is not configured in server environment variables.",
    };
  }

  const secret = process.env.N8N_WEBHOOK_SECRET || "";
  const body = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    data: payload,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-BrokerCRM-Event": event,
  };

  if (secret) {
    const signature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");
    headers["X-BrokerCRM-Signature"] = signature;
    headers["X-Webhook-Secret"] = secret;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    return {
      dispatched: res.ok,
      configured: true,
      event,
      statusCode: res.status,
      ...(res.ok ? {} : { reason: `n8n responded with status ${res.status}` }),
    };
  } catch (err) {
    return {
      dispatched: false,
      configured: true,
      event,
      reason: err instanceof Error ? err.message : "Failed to reach n8n webhook",
    };
  }
}
