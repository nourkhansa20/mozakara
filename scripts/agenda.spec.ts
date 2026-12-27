import { test, expect } from "@playwright/test";
import { signup } from "./auth-helpers";
test("personal agenda persists and stays private across browser sessions", async ({
  page,
  browser,
}) => {
  await signup(page);
  const add = page.getByRole("button", { name: "إضافة مهمة", exact: true });
  await add.click();
  await page.getByLabel("العنوان").fill("مهمة للتحقق");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  const task = page.getByRole("checkbox", { name: "مهمة للتحقق", exact: true });
  await task.click();
  await expect(task).toBeChecked();
  await page.reload();
  await expect(task).toBeChecked();
  await page.getByRole("checkbox", { name: "شرب الماء" }).click();
  await expect(page.getByRole("checkbox", { name: "شرب الماء" })).toBeChecked();
  await page.getByRole("button", { name: "تعديل ملاحظة" }).click();
  await page.getByLabel("ملاحظة اليوم", { exact: true }).fill("ملاحظة الاختبار");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "ملاحظة الاختبار" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "الأسبوع التالي" }).click();
  await expect(task).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: "شرب الماء" }),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "اليوم", exact: true }).click();
  await expect(task).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "شرب الماء" })).toBeChecked();
  await page.getByRole("button", { name: "أهدافي", exact: true }).click();
  await page.getByRole("button", { name: "إضافة هدف" }).click();
  await page.getByLabel("العنوان").fill("إنهاء كتاب");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await page.getByRole("button", { name: "تحديد كمكتمل" }).click();
  await expect(
    page.getByRole("button", { name: "مكتمل", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "لوحة الرؤية", exact: true }).click();
  await page.getByRole("button", { name: "إضافة رؤية" }).click();
  await page.getByLabel("العنوان").fill("حديقتي");
  await page.locator("input[type=file]").setInputFiles("public/meadow.webp");
  await expect(page.getByAltText("معاينة الرؤية")).toBeVisible();
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "حديقتي" })).toBeVisible();
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signup(otherPage);
  await expect(
    otherPage.getByRole("checkbox", { name: "شرب الماء" }),
  ).toBeVisible();
  await expect(
    otherPage.getByRole("checkbox", { name: "مهمة للتحقق" }),
  ).toHaveCount(0);
  await other.close();
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole("button", { name: "أجندتي", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "تعديل مهمة للتحقق" }).click();
  await page.getByLabel("العنوان").fill("مهمة معدلة");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await page.getByRole("button", { name: "تعديل مهمة معدلة" }).click();
  await page.getByRole("button", { name: "حذف", exact: true }).click();
  await page.getByRole("button", { name: "تأكيد الحذف" }).click();
  await expect(page.getByRole("checkbox", { name: "مهمة معدلة" })).toHaveCount(
    0,
  );
});
test("stale changes preserve saved tasks and the editor restores keyboard focus", async ({
  page,
  context,
}) => {
  await signup(page);
  const add = page.getByRole("button", { name: "إضافة مهمة", exact: true });
  await expect(add).toBeEnabled();
  const second = await context.newPage();
  await second.goto(page.url());
  await expect(
    second.getByRole("button", { name: "إضافة مهمة", exact: true }),
  ).toBeEnabled();
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  await add.click();
  await page.getByLabel("العنوان").fill("عنصر النافذة الأولى");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "عنصر النافذة الأولى" }),
  ).toBeVisible();
  await second.getByRole("button", { name: "إضافة مهمة", exact: true }).click();
  await second.getByLabel("العنوان").fill("عنصر النافذة الثانية");
  await second.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(second.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(second.getByLabel("العنوان")).toHaveValue(
    "عنصر النافذة الثانية",
  );
  await second.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(
    second.getByRole("checkbox", { name: "عنصر النافذة الثانية" }),
  ).toBeVisible();
  await expect(
    second.getByRole("checkbox", { name: "عنصر النافذة الأولى" }),
  ).toBeVisible();
});
