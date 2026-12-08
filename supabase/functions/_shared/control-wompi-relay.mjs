const CONTROL_REFERENCE = /^SPM-CONTROL-\d{8}-[A-F0-9]{12}$/;
const TRANSACTION_ID = /^[a-zA-Z0-9-]{5,100}$/;
const WOMPI_STATUSES = new Set(["PENDING", "APPROVED", "DECLINED", "VOIDED", "ERROR"]);
const CONTROL_FORWARD_URL =
  "https://spmdigitalwellness.lovable.app/api/public/webhooks/wompi-forward";
const encoder = new TextEncoder();

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function forwardVerifiedControlTransaction(transaction, environment, config) {
  if (environment !== "prod" || !CONTROL_REFERENCE.test(transaction?.reference ?? "")) return false;
  if (config.enabled !== "true") return false;

  const secret = config.secret?.trim();
  if (!secret || secret.length < 32) throw new Error("Control event relay is not configured");
  if (!TRANSACTION_ID.test(transaction.id ?? "") || transaction.amount_in_cents !== 12_900_000 ||
      transaction.currency !== "COP" || !WOMPI_STATUSES.has(transaction.status)) {
    throw new Error("Invalid verified SPM Control transaction");
  }

  // The receiver verifies ownership of the order and independently reads Wompi by ID.
  // Keep Wompi customer, document and payment-instrument data out of the forwarded body.
  const body = JSON.stringify({
    version: 1,
    environment: "prod",
    transactionId: transaction.id,
    reference: transaction.reference,
    status: transaction.status,
    amountInCents: transaction.amount_in_cents,
    currency: transaction.currency,
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomUUID();
  const digest = hex(await crypto.subtle.digest("SHA-256", encoder.encode(body)));
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const message = encoder.encode(`spm-control-wompi-prod-v1.${timestamp}.${nonce}.${digest}`);
  const signature = hex(await crypto.subtle.sign("HMAC", key, message));
  const response = await fetch(CONTROL_FORWARD_URL, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
    headers: {
      "Content-Type": "application/json",
      "X-SPM-Timestamp": timestamp,
      "X-SPM-Nonce": nonce,
      "X-SPM-Signature": signature,
    },
    body,
  });
  // A downstream outage must propagate to Wompi. It can retry the original event.
  if (!response.ok) throw new Error("Control event relay failed");
  const responseType = response.headers.get("content-type")?.split(";")[0];
  if (responseType !== "application/json") throw new Error("Invalid Control event acknowledgment");
  const acknowledgment = await response.json();
  if (acknowledgment?.version !== 1 || acknowledgment.accepted !== true ||
      acknowledgment.transactionId !== transaction.id || acknowledgment.reference !== transaction.reference) {
    throw new Error("Invalid Control event acknowledgment");
  }
  return true;
}
