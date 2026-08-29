import { Resend } from "resend";
import { queueOutboxMessage } from "@/lib/data";
import { defaultEmailFrom } from "@/lib/product";

export async function sendEmail(workspaceId: string, to: string, subject: string, body: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || defaultEmailFrom;

  if (!apiKey) {
    return queueOutboxMessage(workspaceId, {
      to,
      subject,
      body,
      provider: "local",
      status: "queued"
    });
  }

  const resend = new Resend(apiKey);
  await resend.emails.send({
    from,
    to,
    subject,
    text: body
  });

  return queueOutboxMessage(workspaceId, {
    to,
    subject,
    body,
    provider: "resend",
    status: "sent"
  });
}
