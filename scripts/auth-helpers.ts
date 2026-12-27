import { expect, type Page } from "@playwright/test";

export async function signup(page: Page) {
  const email = `test-${crypto.randomUUID()}@example.com`;
  const password = "A private planner passphrase 123!";
  await page.goto("/signup");
  await page.getByLabel("الاسم", { exact: true }).fill("حساب الاختبار");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "إنشاء حساب", exact: true }).click();
  await expect(page.getByRole("button", { name: "تسجيل الخروج", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "إضافة مهمة", exact: true })).toBeEnabled();
  return { email, password };
}

export async function login(page: Page, account: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(account.email);
  await page.getByLabel("كلمة المرور", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByRole("button", { name: "إضافة مهمة", exact: true })).toBeEnabled();
}
