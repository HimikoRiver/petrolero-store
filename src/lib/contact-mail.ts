import "server-only";
import nodemailer from "nodemailer";

const localMailpit = () =>
  ["127.0.0.1", "localhost"].includes(process.env.SMTP_HOST ?? "") &&
  Number(process.env.SMTP_PORT) === 1025 &&
  process.env.SMTP_SECURE !== "true";

export function getContactRecipient() {
  const port = Number(process.env.SMTP_PORT);
  if (!process.env.SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 ||
      !process.env.SMTP_USER || !process.env.SMTP_PASSWORD || !process.env.SMTP_FROM) return null;

  // A local preview must never route to the customer's real mailbox.
  if (localMailpit()) return "contact@petrolero.test";

  const to = process.env.CONTACT_FORM_TO?.trim();
  return to && /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/u.test(to) ? to : null;
}

type ContactMessage = {
  name: string;
  email: string;
  phone: string;
  message: string;
  recipient: string;
};

export async function sendContactMail({ name, email, phone, message, recipient }: ContactMessage) {
  const secure = process.env.SMTP_SECURE === "true";
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!,
    port: Number(process.env.SMTP_PORT),
    secure,
    requireTLS: !secure && !localMailpit(),
    auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASSWORD! },
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 12_000,
  });

  const result = await transporter.sendMail({
    from: process.env.SMTP_FROM!,
    to: recipient,
    replyTo: { address: email, name: "" },
    subject: "Обращение с сайта Petrolero",
    text: [
      message,
      "",
      "Контактные данные:",
      "Имя: " + name,
      "Электронная почта: " + email,
      "Телефон: " + (phone || "Не указан"),
    ].join("\n"),
  });
  return result.accepted.length > 0;
}
