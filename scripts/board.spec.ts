import { test, expect, type Page } from "@playwright/test";
import { signup } from "./auth-helpers";

test.beforeEach(async ({ context, page }) => {
  const bytes = crypto.getRandomValues(new Uint8Array(2));
  await context.setExtraHTTPHeaders({
    "x-playwright-client-ip": `198.18.${bytes[0]}.${bytes[1]}`,
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const tile = (page: Page, id: string) => page.locator(`[data-card-id="${id}"]`);

test("all built-in and custom cards share a draggable grid with saved sizes and visibility", async ({
  page,
}) => {
  await signup(page);
  const add = page.getByRole("button", { name: "إضافة بطاقة", exact: true });
  const addBox = await add.boundingBox();
  const weekBox = await tile(page, "week").boundingBox();
  expect(addBox!.y).toBeLessThan(weekBox!.y);
  await expect(page.locator(".agenda-grid > .dashboard-tile")).toHaveCount(5);
  await page.screenshot({
    path: "test-results/board-default-desktop.png",
    fullPage: true,
  });
  const progress = tile(page, "progress");
  const before = await progress.boundingBox();
  await progress
    .getByRole("button", { name: "تحريك بطاقة تقدّم اليوم" })
    .scrollIntoViewIfNeeded();
  const handle = await progress
    .getByRole("button", { name: "تحريك بطاقة تقدّم اليوم" })
    .boundingBox();
  const target = await tile(page, "tasks").boundingBox();
  await page.mouse.move(
    handle!.x + handle!.width / 2,
    handle!.y + handle!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(target!.x + target!.width - 90, target!.y + 30, {
    steps: 20,
  });
  await page.mouse.up();
  await expect(page.getByRole("status")).toHaveText("تم حفظ ترتيب البطاقات.");
  const moved = await progress.boundingBox();
  expect(
    Math.abs(moved!.x - before!.x) + Math.abs(moved!.y - before!.y),
  ).toBeGreaterThan(80);
  await page.reload();
  await expect(
    progress.getByRole("button", { name: "تحريك بطاقة تقدّم اليوم" }),
  ).toBeEnabled();
  await expect
    .poll(async () => Math.round((await progress.boundingBox())!.x))
    .toBe(Math.round(moved!.x));
  // Exercise all four physical corners, including RTL handle mirroring.
  await expect(progress.locator(".react-resizable-handle")).toHaveCount(4);
  for (const corner of ["sw", "se", "nw", "ne"]) {
    const resize = progress.locator(`.react-resizable-handle-${corner}`);
    await resize.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    const resizeBox = await resize.boundingBox();
    const oldHeight = (await progress.boundingBox())!.height;
    const x = resizeBox!.x + resizeBox!.width / 2;
    const y = resizeBox!.y + resizeBox!.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + (corner.startsWith("n") ? -64 : 64), { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole("status")).toHaveText("تم حفظ ترتيب البطاقات.");
    await expect
      .poll(async () => (await progress.boundingBox())!.height)
      .toBeGreaterThan(oldHeight + 30);
  }
  const resizedHeight = (await progress.boundingBox())!.height;
  await page.reload();
  await expect
    .poll(async () => (await progress.boundingBox())?.height)
    .toBe(resizedHeight);
  await page.getByRole("button", { name: "إضافة مهمة", exact: true }).click();
  await page.getByLabel("العنوان").fill("مهمة لا تضيع بالإخفاء");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await page.getByRole("button", { name: "خيارات بطاقة مهام اليوم" }).click();
  await page.getByRole("menuitem", { name: "إخفاء البطاقة" }).click();
  await expect(tile(page, "tasks")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "إدارة البطاقات" }),
  ).toBeEnabled();
  await expect(tile(page, "tasks")).toHaveCount(0);
  await page.getByRole("button", { name: "إدارة البطاقات" }).click();
  const tasksToggle = page.getByRole("menuitemcheckbox", {
    name: "مهام اليوم",
    exact: true,
  });
  await expect(tasksToggle).not.toBeChecked();
  await tasksToggle.click();
  await expect(tasksToggle).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("checkbox", { name: "مهمة لا تضيع بالإخفاء" }),
  ).toBeVisible();
  await add.click();
  await page.getByLabel("العنوان").fill("بطاقة قابلة للسحب");
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "تحريك بطاقة بطاقة قابلة للسحب" }),
  ).toBeVisible();
  await expect(page.locator(".agenda-grid > .dashboard-tile")).toHaveCount(6);
  await page.screenshot({
    path: "test-results/board-desktop.png",
    fullPage: true,
  });
});

test("keyboard and menu moves persist; mobile rearrangement does not overwrite desktop", async ({
  page,
}) => {
  await signup(page);
  const progress = tile(page, "progress");
  const originalX = (await progress.boundingBox())!.x;
  await page.getByRole("button", { name: "خيارات بطاقة تقدّم اليوم" }).click();
  await page.getByRole("menuitem", { name: "نقل للأعلى", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("تم حفظ ترتيب البطاقات.");
  await expect
    .poll(async () => (await progress.boundingBox())!.x)
    .not.toBe(originalX);
  const desktop = await progress.boundingBox();
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(page.locator(".board-container")).toHaveAttribute(
    "data-board-breakpoint",
    "narrow",
  );
  await expect(
    progress.getByRole("button", { name: "تحريك بطاقة تقدّم اليوم" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "تحريك بطاقة تقدّم اليوم" }).focus();
  const mobileSave = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" && !!r.request().headers()["next-action"],
  );
  await page.keyboard.press("ArrowUp");
  await mobileSave;
  await expect(page.getByRole("status")).toHaveText("تم حفظ ترتيب البطاقات.");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "إضافة بطاقة", exact: true }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect
    .poll(
      async () =>
        (await progress.boundingBox())!.y -
        (await tile(page, "tasks").boundingBox())!.y,
    )
    .toBeLessThan(0);
  await page.screenshot({
    path: "test-results/board-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator(".board-container")).toHaveAttribute(
    "data-board-breakpoint",
    "wide",
  );
  await expect
    .poll(async () => Math.round((await progress.boundingBox())!.x))
    .toBe(Math.round(desktop!.x));
  await expect
    .poll(async () => Math.round((await progress.boundingBox())!.y))
    .toBe(Math.round(desktop!.y));
  await page.getByRole("button", { name: "إدارة البطاقات" }).click();
  for (const name of [
    "التقويم الأسبوعي",
    "مهام اليوم",
    "تقدّم اليوم",
    "عاداتي اليومية",
    "ملاحظات اليوم",
  ]) {
    const toggle = page.getByRole("menuitemcheckbox", { name, exact: true });
    await expect(toggle).toBeEnabled();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".board-empty")).toBeVisible();
  await page.getByRole("button", { name: "إدارة البطاقات" }).click();
  await page
    .getByRole("menuitemcheckbox", { name: "التقويم الأسبوعي", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(tile(page, "week")).toBeVisible();
});

test("layout saves reject foreign IDs and invalid dimensions and preserve newer changes", async ({
  page,
  context,
  baseURL,
}) => {
  await signup(page);
  const second = await context.newPage();
  await second.goto("/");
  await expect(
    second.getByRole("button", { name: "إضافة بطاقة", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "خيارات بطاقة تقدّم اليوم" }).click();
  const saving = page.waitForRequest(
    (r) => r.method() === "POST" && !!r.headers()["next-action"],
  );
  await page.getByRole("menuitem", { name: "عرض كامل", exact: true }).click();
  const saved = await saving;
  await expect(page.getByRole("status")).toHaveText("تم حفظ ترتيب البطاقات.");
  const headers = {
    "next-action": saved.headers()["next-action"],
    "content-type": "text/plain;charset=UTF-8",
    origin: baseURL!,
  };
  const body = JSON.parse(saved.postData()!);
  body[0] += 1;
  body[1].layout[0].i = crypto.randomUUID();
  const foreign = await page.request.post("/", {
    headers,
    data: JSON.stringify(body),
  });
  expect(await foreign.text()).toContain("ترتيب البطاقات غير صالح");
  body[1].layout[0].i = "week";
  body[1].layout[0].w = 13;
  const invalid = await page.request.post("/", {
    headers,
    data: JSON.stringify(body),
  });
  expect(await invalid.text()).toContain("تحقّق من المعلومات");
  body[1].layout[0].w = 12;
  body[1].layout.push({ ...body[1].layout[0] });
  const duplicate = await page.request.post("/", {
    headers,
    data: JSON.stringify(body),
  });
  expect(await duplicate.text()).toContain("تحقّق من المعلومات");
  await second.getByRole("button", { name: "خيارات بطاقة مهام اليوم" }).click();
  await second.getByRole("menuitem", { name: "إخفاء البطاقة" }).click();
  await expect(
    second.getByRole("alert").filter({ hasText: "تغيّرت البيانات" }),
  ).toBeVisible();
  await expect(tile(second, "tasks")).toBeVisible();
  await expect
    .poll(async () => (await tile(second, "progress").boundingBox())!.width)
    .toBeGreaterThan(1000);
  await second.getByRole("button", { name: "خيارات بطاقة مهام اليوم" }).click();
  await second.getByRole("menuitem", { name: "إخفاء البطاقة" }).click();
  await expect(tile(second, "tasks")).toHaveCount(0);
});
