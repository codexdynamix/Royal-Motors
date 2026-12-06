import { randomBytes, pbkdf2Sync } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";

const email = process.env.ROYAL_CRM_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ROYAL_CRM_ADMIN_PASSWORD;
const mailFrom = process.env.ROYAL_CRM_MAIL_FROM?.trim().toLowerCase() || "no-reply@royalmotorszw.com";
const outputDirectory = new URL("../dist/storage/", import.meta.url);
const outputFile = new URL("../dist/storage/crm-config-seed.json", import.meta.url);

await mkdir(outputDirectory, { recursive: true });

if (!email || !password) {
  await rm(outputFile, { force: true });
  console.log("[crm] Admin credentials are not configured; CRM sign-in remains disabled.");
  process.exit(0);
}

if (
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailFrom) ||
  password.length === 0 ||
  password.length > 1024
) {
  throw new Error("CRM deployment secrets need valid admin and sender email addresses and a password of 1 to 1024 characters.");
}

const passwordSalt = randomBytes(16).toString("hex");
const iterations = 310000;
const passwordHash = pbkdf2Sync(password, passwordSalt, iterations, 32, "sha256").toString("hex");
const config = { adminEmail: email, mailFrom, passwordSalt, passwordHash, iterations, authVersion: randomBytes(32).toString("hex") };
await writeFile(outputFile, `${JSON.stringify(config)}\n`, { mode: 0o640 });
console.log("[crm] Secure admin password verifier generated for deployment.");
