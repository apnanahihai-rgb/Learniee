import { randomUUID } from "node:crypto";

import { SESClient, SendEmailCommand, SendRawEmailCommand } from "@aws-sdk/client-ses";

/**
 * All app-sent email goes through Amazon SES from our own verified domain.
 *
 * Env vars:
 *  - SES_FROM_EMAIL           required, on a verified SES identity, e.g. no-reply@learniee.in
 *  - SES_FROM_NAME            optional display name, default "Learniee"
 *  - SES_REPLY_TO             optional, e.g. support@learniee.in
 *  - SES_CONFIGURATION_SET    optional SES configuration set (bounce/complaint tracking)
 *  - AWS_REGION               SES region, e.g. ap-south-1
 *
 * Inbox placement also needs DNS: DKIM (Easy DKIM), SPF via custom MAIL FROM,
 * and DMARC — see docs/EMAIL-DELIVERABILITY-SETUP.md.
 */

const REGION = process.env.AWS_REGION || "ap-south-1";
const client = new SESClient({ region: REGION });

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getSource(): string {
  const email = process.env.SES_FROM_EMAIL?.trim();
  if (!email) {
    throw new Error("SES_FROM_EMAIL is not configured.");
  }
  // Already "Name <email>" — use as is.
  if (email.includes("<")) return email;
  const name = (process.env.SES_FROM_NAME ?? "Learniee").replace(/["<>\r\n]/g, "").trim();
  return name ? `"${name}" <${email}>` : email;
}

function layout(
  heading: string,
  bodyHtml: string,
  footer = "This is an automated message from Learniee. Please do not share this email with anyone.",
): string {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f5f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px;">
<tr><td style="font-size:20px;font-weight:bold;color:#6d28d9;padding-bottom:16px;">Learniee</td></tr>
<tr><td style="font-size:16px;font-weight:bold;padding-bottom:12px;">${escapeHtml(heading)}</td></tr>
<tr><td style="font-size:14px;line-height:22px;">${bodyHtml}</td></tr>
<tr><td style="font-size:12px;color:#6b7280;padding-top:24px;">${escapeHtml(footer)}</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

async function sendEmail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const replyTo = process.env.SES_REPLY_TO?.trim();
  const configurationSet = process.env.SES_CONFIGURATION_SET?.trim();

  try {
    await client.send(
      new SendEmailCommand({
        Source: getSource(),
        Destination: { ToAddresses: [opts.to] },
        ...(replyTo ? { ReplyToAddresses: [replyTo] } : {}),
        ...(configurationSet ? { ConfigurationSetName: configurationSet } : {}),
        Message: {
          Subject: { Data: opts.subject, Charset: "UTF-8" },
          Body: {
            Text: { Data: opts.text, Charset: "UTF-8" },
            Html: { Data: opts.html, Charset: "UTF-8" },
          },
        },
      }),
    );
  } catch (err) {
    console.error("SES send failed:", err);
    throw new Error("Could not send email. Please try again.");
  }
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  await sendEmail({
    to,
    subject: "Your Learniee verification code",
    text: `Your Learniee verification code is ${code}. It expires in 10 minutes. If you didn't request this, ignore this email.`,
    html: layout(
      "Your verification code",
      `<p style="margin:0 0 16px;">Use this code to verify your email:</p>
<p style="margin:0 0 16px;font-size:28px;letter-spacing:6px;font-weight:bold;">${escapeHtml(code)}</p>
<p style="margin:0;">It expires in 10 minutes. If you didn't request this, you can ignore this email.</p>`,
    ),
  });
}

export async function sendTempPasswordEmail(
  to: string,
  firstName: string,
  tempPassword: string,
): Promise<void> {
  await sendEmail({
    to,
    subject: "Your Learniee staff account",
    text: `Hi ${firstName},\n\nAn admin has created a Learniee staff account for you.\n\nEmail: ${to}\nTemporary password: ${tempPassword}\n\nLog in at the Learniee login page — you'll be asked to set a new password on first login.`,
    html: layout(
      "Your staff account is ready",
      `<p style="margin:0 0 12px;">Hi ${escapeHtml(firstName)},</p>
<p style="margin:0 0 12px;">An admin has created a Learniee staff account for you.</p>
<p style="margin:0 0 12px;">Email: <b>${escapeHtml(to)}</b><br>Temporary password: <b>${escapeHtml(tempPassword)}</b></p>
<p style="margin:0;">Log in at the Learniee login page — you'll be asked to set a new password on first login.</p>`,
    ),
  });
}

const base64Lines = (value: string) =>
  Buffer.from(value, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");

/** RFC 2047 header encoding, split so no header line gets too long. */
function encodeHeader(value: string): string {
  const chunks = value.match(/.{1,12}/gu) ?? [""];

  return chunks
    .map((chunk) => `=?UTF-8?B?${Buffer.from(chunk, "utf8").toString("base64")}?=`)
    .join("\r\n ");
}

/**
 * Like sendEmail, plus the List-Unsubscribe headers mail apps use for their
 * one-click "Unsubscribe" button. Needs `ses:SendRawEmail`.
 */
async function sendUnsubscribableEmail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
  unsubscribeUrl: string;
}): Promise<void> {
  if (/[\r\n]/.test(opts.to)) throw new Error("Invalid email address.");

  const boundary = `learniee-${randomUUID()}`;
  const replyTo = process.env.SES_REPLY_TO?.trim();
  const configurationSet = process.env.SES_CONFIGURATION_SET?.trim();
  const part = (type: string, body: string) =>
    `--${boundary}\r\nContent-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${base64Lines(body)}\r\n`;

  const mime = [
    `From: ${getSource()}`,
    `To: ${opts.to}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: ${encodeHeader(opts.subject)}`,
    `List-Unsubscribe: <${opts.unsubscribeUrl}>`,
    "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `${part("text/plain", opts.text)}${part("text/html", opts.html)}--${boundary}--`,
  ].join("\r\n");

  try {
    await client.send(
      new SendRawEmailCommand({
        Source: getSource(),
        Destinations: [opts.to],
        RawMessage: { Data: Buffer.from(mime, "utf8") },
        ...(configurationSet ? { ConfigurationSetName: configurationSet } : {}),
      }),
    );
  } catch (err) {
    console.error("SES send failed:", err);
    throw new Error("Could not send email. Please try again.");
  }
}

/** A receipt, payment alert or Admin announcement. `message` is plain text. */
export async function sendNotificationEmail(opts: {
  to: string;
  subject: string;
  message: string;
  url?: string | null;
  footer?: string | null;
  unsubscribeUrl?: string | null;
}): Promise<void> {
  const subject = opts.subject.replace(/[\r\n]+/g, " ").trim();
  const footer =
    opts.footer || "You can choose which emails you get in your Learniee account settings.";
  const button = opts.url
    ? `<p style="margin:16px 0 0;"><a href="${escapeHtml(opts.url)}" style="display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;border-radius:8px;padding:10px 18px;font-weight:bold;">Open Learniee</a></p>`
    : "";
  const unsubscribeLink = opts.unsubscribeUrl
    ? `<p style="margin:16px 0 0;font-size:12px;"><a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:#6b7280;">Unsubscribe from announcements</a></p>`
    : "";

  const email = {
    to: opts.to,
    subject,
    text: [
      opts.message,
      opts.url,
      footer,
      opts.unsubscribeUrl ? `Unsubscribe: ${opts.unsubscribeUrl}` : null,
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: layout(
      subject,
      `<p style="margin:0;">${escapeHtml(opts.message).replace(/\r?\n/g, "<br>")}</p>${button}${unsubscribeLink}`,
      footer,
    ),
  };

  if (opts.unsubscribeUrl) {
    await sendUnsubscribableEmail({ ...email, unsubscribeUrl: opts.unsubscribeUrl });
  } else {
    await sendEmail(email);
  }
}
