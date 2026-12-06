import * as webpush from "web-push";

export function isPushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

/** Public key có thể gửi cho client; private key KHÔNG bao giờ rời server. */
export function getVapidPublicKey(): string {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY ?? "";
}

let configured = false;

export function configureWebPush(): boolean {
  if (!isPushConfigured()) return false;
  if (configured) return true;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:lyly6@example.com",
    process.env.VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  configured = true;
  return true;
}

export { webpush };
