import "server-only";

import { getSurchargePercent } from "@/lib/internationalPayments";
import { getRazorpayMode, type RazorpayMode } from "@/lib/razorpay";
import { isRazorpayXEnabled } from "@/lib/razorpayX";
import { absoluteUrl } from "@/lib/siteUrl";

/**
 * What the server's env says about payments, for Admin to read.
 * Secrets are only ever reported as set / missing; their values never leave
 * this file.
 */

export interface SetupItem {
  label: string;
  envName: string;
  isSet: boolean;
  /** Only for values that are safe to show. */
  shown?: string;
}

const read = (name: string) => (process.env[name] ?? "").trim();

const secret = (label: string, envName: string): SetupItem => ({
  label,
  envName,
  isSet: Boolean(read(envName)),
});

const mask = (value: string) =>
  value.length > 13 ? `${value.slice(0, 9)}…${value.slice(-4)}` : "Set";

function keyId(label: string, envName: string): SetupItem {
  const value = read(envName);
  return { label, envName, isSet: Boolean(value), shown: value ? mask(value) : undefined };
}

function razorpayKeys(mode: RazorpayMode): SetupItem[] {
  const prefix = `RAZORPAY_${mode.toUpperCase()}_`;

  return [
    keyId("Key ID", `${prefix}KEY_ID`),
    secret("Key secret", `${prefix}KEY_SECRET`),
    secret("Webhook secret", `${prefix}WEBHOOK_SECRET`),
  ];
}

export function getPaymentSetup() {
  // getRazorpayMode() throws on a typo; show that instead of an error page.
  let mode: RazorpayMode | null = null;
  try {
    mode = getRazorpayMode();
  } catch {
    mode = null;
  }

  const keys = mode ? razorpayKeys(mode) : [];
  const problems: string[] = [];

  if (!mode) {
    problems.push('RAZORPAY_MODE must be "test" or "live". Payments will fail until it is fixed.');
  } else {
    for (const item of keys) {
      if (!item.isSet) problems.push(`${item.envName} is missing.`);
    }

    const id = read(`RAZORPAY_${mode.toUpperCase()}_KEY_ID`);
    if (id && !id.startsWith(`rzp_${mode}_`)) {
      problems.push(`The key ID in use is not a ${mode} key (it should start with rzp_${mode}_).`);
    }
  }

  const payoutsOn = isRazorpayXEnabled();
  const payoutKeys: SetupItem[] = [
    keyId("Key ID", "RAZORPAYX_KEY_ID"),
    secret("Key secret", "RAZORPAYX_KEY_SECRET"),
    secret("Account number", "RAZORPAYX_ACCOUNT_NUMBER"),
    secret("Webhook secret", "RAZORPAYX_WEBHOOK_SECRET"),
  ];

  if (payoutsOn) {
    for (const item of payoutKeys) {
      if (!item.isSet) problems.push(`${item.envName} is missing.`);
    }
  }

  return {
    mode,
    keys,
    problems,
    webhookUrl: absoluteUrl("/api/webhooks/razorpay"),
    surchargePercent: getSurchargePercent(),
    payoutsOn,
    payoutKeys,
    payoutMode: read("RAZORPAYX_PAYOUT_MODE").toUpperCase() || "IMPS",
    payoutWebhookUrl: absoluteUrl("/api/webhooks/razorpayx"),
  };
}
