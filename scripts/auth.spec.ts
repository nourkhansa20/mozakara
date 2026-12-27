import { test, expect } from "@playwright/test";
import { login, signup } from "./auth-helpers";
import { MongoClient, ObjectId } from "mongodb";

test("accounts isolate reads and forged writes, persist across devices, and revoke logout sessions", async ({ page, browser, baseURL }) => {
  const account = await signup(page);
  await page.getByRole("button", { name: "إضافة مهمة", exact: true }).click();
  await page.getByLabel("العنوان").fill("مهمة سرية للحساب الأول");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();

  const task = page.getByRole("checkbox", { name: "مهمة سرية للحساب الأول", exact: true });
  const toggleRequest = page.waitForRequest(r => r.method() === "POST" && !!r.headers()["next-action"]);
  await task.click();
  const toggle = await toggleRequest;
  await expect(task).toBeChecked();

  await page.getByRole("button", { name: "أهدافي", exact: true }).click();
  await page.getByRole("button", { name: "إضافة هدف" }).click();
  await page.getByLabel("العنوان").fill("هدف سري للحساب الأول");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  const journalRequest = page.waitForRequest(r => r.method() === "POST" && !!r.headers()["next-action"]);
  await page.getByRole("button", { name: "تحديد كمكتمل" }).click();
  const journalToggle = await journalRequest;
  await expect(page.getByRole("button", { name: "مكتمل", exact: true })).toHaveAttribute("aria-pressed", "true");

  const other = await browser.newContext();
  const second = await other.newPage();
  await signup(second);
  await expect(second.getByText("مهمة سرية للحساب الأول", { exact: true })).toHaveCount(0);
  const headers = { "next-action": toggle.headers()["next-action"], "content-type": "text/plain;charset=UTF-8", origin: baseURL! };
  const body = JSON.parse(toggle.postData()!);
  body[1] = 0;
  const forged = await other.request.post("/", { headers, data: JSON.stringify(body) });
  expect(await forged.text()).not.toContain("مهمة سرية للحساب الأول");
  await second.getByRole("button", { name: "أهدافي", exact: true }).click();
  await expect(second.getByText("هدف سري للحساب الأول", { exact: true })).toHaveCount(0);
  const journalBody = JSON.parse(journalToggle.postData()!);
  journalBody[0] = 0;
  const forgedJournal = await other.request.post("/", {
    headers: { ...headers, "next-action": journalToggle.headers()["next-action"] },
    data: JSON.stringify(journalBody),
  });
  expect(await forgedJournal.text()).not.toContain("هدف سري للحساب الأول");

  const anonymous = await browser.newContext();
  const denied = await anonymous.request.post("/", { headers, data: toggle.postData()! });
  expect(await denied.text()).not.toContain("مهمة سرية للحساب الأول");
  const anonymousPage = await anonymous.newPage();
  await anonymousPage.goto("/");
  await expect(anonymousPage).toHaveURL(/\/login$/);
  await anonymous.close();

  await page.reload();
  await expect(task).toBeChecked();
  const cookies = await page.context().cookies();
  const oldCookie = cookies.map(c => `${c.name}=${c.value}`).join("; ");
  const sessionCookie = cookies.find(c => c.name.includes("session_token"));
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Lax");
  await page.getByRole("button", { name: "تسجيل الخروج", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  const revoked = await other.request.get("/api/auth/get-session", { headers: { cookie: oldCookie } });
  expect(await revoked.json()).toBeNull();

  await second.getByRole("button", { name: "تسجيل الخروج", exact: true }).click();
  await expect(second).toHaveURL(/\/login$/);
  await login(second, account);
  await expect(second.getByRole("checkbox", { name: "مهمة سرية للحساب الأول", exact: true })).toBeChecked();
  await second.getByRole("button", { name: "أهدافي", exact: true }).click();
  await expect(second.getByText("هدف سري للحساب الأول", { exact: true })).toBeVisible();
  await expect(second.getByRole("button", { name: "مكتمل", exact: true })).toHaveAttribute("aria-pressed", "true");
  const active = await (await other.request.get("/api/auth/get-session")).json();
  const mongo = new MongoClient(process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27028/mozakara_test");
  try {
    await mongo.db().collection("session").updateOne(
      { _id: new ObjectId(active.session.id) },
      { $set: { expiresAt: new Date(Date.now() - 60_000) } },
    );
  } finally { await mongo.close(); }
  await second.reload();
  await expect(second).toHaveURL(/\/login$/);
  await other.close();
});

test("auth rejects invalid credentials, weak passwords, duplicate accounts and cross-origin writes", async ({ page, request, baseURL }) => {
  const account = await signup(page);
  const headers = { origin: baseURL! };
  const weak = await request.post("/api/auth/sign-up/email", {
    headers, data: { name: "Test", email: `weak-${crypto.randomUUID()}@example.com`, password: "short" },
  });
  expect(weak.ok()).toBe(false);
  const duplicate = await request.post("/api/auth/sign-up/email", {
    headers, data: { name: "Duplicate", ...account },
  });
  expect(duplicate.ok()).toBe(false);
  const csrf = await page.request.post("/api/auth/sign-out", { headers: { origin: "https://untrusted.example" }, data: {} });
  expect(csrf.status()).toBe(403);
  await page.reload();
  await expect(page.getByRole("button", { name: "تسجيل الخروج", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "تسجيل الخروج", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("البريد الإلكتروني").fill(account.email);
  await page.getByLabel("كلمة المرور", { exact: true }).fill("incorrect password");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  const error = page.getByRole("alert").filter({ hasText: "غير صحيحة" });
  await expect(error).toBeVisible();
  await expect(error).toBeFocused();
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/login-mobile.png", fullPage: true });
  await login(page, account);
});
