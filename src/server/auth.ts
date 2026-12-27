import "server-only";
import { betterAuth } from "better-auth/minimal";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { db, mongoClient } from "./db";

const configSchema = z.object({
  secret: z.string().min(32).refine(value => !value.startsWith("replace-with-"), "Set a private random BETTER_AUTH_SECRET"),
  url: z.url(),
});

function createAuth() {
  const config = configSchema.parse({
    secret: process.env.BETTER_AUTH_SECRET,
    url: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  });
  const url = new URL(config.url);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use HTTPS in production");
  }
  return betterAuth({
    appName: "ورقة",
    secret: config.secret,
    baseURL: config.url,
    database: mongodbAdapter(db(), { client: mongoClient(), transaction: false }),
    trustedOrigins: process.env.NODE_ENV === "production"
      ? [url.origin]
      : [url.origin, "http://localhost:3000", "http://127.0.0.1:3000"],
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
    user: { changeEmail: { enabled: false } },
    databaseHooks: {
      user: { create: { before: async user => {
        const parsed = z.object({
          name: z.string().trim().min(1).max(80),
          email: z.email().max(254).transform(value => value.toLowerCase()),
        }).safeParse(user);
        if (!parsed.success) throw new APIError("BAD_REQUEST", { message: "Invalid account information" });
        return { data: { ...user, ...parsed.data } };
      } } },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: false },
    },
    advanced: {
      useSecureCookies: url.protocol === "https:",
      // Trust only a deployment-configured header overwritten by a private proxy.
      ipAddress: { ipAddressHeaders: process.env.AUTH_CLIENT_IP_HEADER ? [process.env.AUTH_CLIENT_IP_HEADER] : [] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 10 },
      },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  auth ??= createAuth();
  return auth;
}

let indexes: Promise<unknown> | undefined;
export async function prepareAuthStorage() {
  // Await critical uniqueness constraints before accepting any auth writes.
  indexes ??= Promise.all([
    db().collection("user").createIndex({ email: 1 }, { name: "user_email_uidx", unique: true }),
    db().collection("session").createIndex({ token: 1 }, { name: "session_token_uidx", unique: true }),
    db().collection("rateLimit").createIndex({ key: 1 }, { name: "rateLimit_key_uidx", unique: true }),
  ]).catch(error => { indexes = undefined; throw error; });
  await indexes;
}
