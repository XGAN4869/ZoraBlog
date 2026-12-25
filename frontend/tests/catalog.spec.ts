import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/session", (route) => route.fulfill({ json: { code: 0, data: { user: null } } }));
});

test("catalogue keeps every article and separates Java topics from reading purpose", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "探索文章" }).click();
  await expect(page).toHaveURL(/\/articles$/);
  const rows = page.locator(".catalog-group a");
  await expect(rows).toHaveCount(40);
  const links = await rows.evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(new Set(links).size).toEqual(links.length);
  await page.locator(".catalog-tabs").getByText("Java", { exact: true }).click();
  await expect(rows).toHaveCount(18);
  await expect(page.locator(".catalog-group h2")).toHaveText(["Java 基础", "Spring 与接口开发", "MyBatis", "MySQL", "搜索与 Redis 实战"]);
  await expect(page.locator("#MySQL a").first()).toContainText("SQL 分类");
  await page.locator(".catalog-filters").getByText("面试必看").click();
  await expect(rows).toHaveCount(7);
  await page.locator(".catalog-filters").getByText("写代码速查").click();
  await expect(rows).toHaveCount(11);
  await rows.first().click();
  await expect(page.locator(".related-reading a")).not.toHaveCount(0);
  await expect(page.locator('[rel="next"]')).toContainText("HashMap");
  await page.locator(".topic-link").click();
  await expect(page.locator(".catalog-group").first()).toBeInViewport();
});

test("each guide question opens the intended section and links back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/blog?category=Java");
  const headings = ["反范式冗余计数", "常用迁移与回填", "联合索引设计", "复合游标分页", "常用代码模板", "点赞 / 收藏 / 关注与取消"];
  for (const [index, title] of headings.entries()) {
    await page.locator(".study-guide a").nth(index).click();
    await expect(page).toHaveURL(/#section-\d+$/);
    const heading = page.locator(new URL(page.url()).hash);
    await expect(heading).toContainText(title);
    await expect(heading).toBeInViewport();
    if (index < headings.length - 1) {
      const next = page.getByRole("link", { name: /下一问/ });
      await next.click();
      await expect(page.locator(new URL(page.url()).hash)).toContainText(headings[index + 1]);
    }
    await page.locator('.related-reading a[href="/articles#user-search"]').click();
    await expect(page.locator(".study-guide")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});

test.describe("narrow screens", () => {
  test.use({ hasTouch: true });
  test("mobile menu can reach an article near the end of Java", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });  
    await page.goto("/articles");  
    await page.getByRole("button", { name: "打开导航菜单" }).tap();  
    await page.getByRole("menuitem", { name: "后端" }).tap();  
    const menu = page.locator(".mobile-topic-menu");  
    await expect(menu).toBeInViewport({ ratio: 0.99 });  
    await menu.getByText(/后端高频架构权衡/).tap();  
    await expect(page.locator(".reading-content h1")).toContainText("后端高频架构权衡");  
    await page.getByRole("button", { name: "打开文章目录" }).click();  
    const sidebar = page.getByRole("navigation", { name: "文章分类目录" });  
    await expect(sidebar.getByRole("button", { name: /搜索与 Redis 实战/ })).toHaveAttribute("aria-expanded", "true");  
  });
});
