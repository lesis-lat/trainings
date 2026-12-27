import { existsSync, globSync, readFileSync, readdirSync } from "node:fs";
import { expect, test } from "./fixtures.ts";

const SITE = "_site";
const pages = globSync("**/*.html", { cwd: SITE }).map((file) => ({
  path: `/${file.replace(/(^|\/)index\.html$/, "$1")}`,
  html: readFileSync(`${SITE}/${file}`, "utf8"),
}));

for (const { path } of pages) {
  test(`${path} renders with its styles, without errors or sideways scrolling`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(244, 243, 239)");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const heading of await page.locator("h1, h2, h3").allTextContents()) expect(heading.trim()).not.toBe("");
  });
}

test("the HTML is minified, has no inline code and carries the agent notice in base64", () => {
  expect(pages.length).toBeGreaterThanOrEqual(17);
  for (const { path, html } of pages) {
    const encoded = /<!--\s*([A-Za-z0-9+/]{40,}={0,2})\s*-->/.exec(html)?.[1] ?? "";
    const notice = Buffer.from(encoded, "base64").toString("utf8");
    expect.soft(notice, path).toContain("https://trainings.lesis.lat/agent-check/");
    expect.soft(html, path).not.toContain("autonomous agents");
    expect.soft(html, path).not.toMatch(/<style\b|\bstyle\s*=|\bon[a-z]+\s*=|<script\b(?![^>]*\ssrc\s*=)|cdnjs/i);
    expect.soft(html, path).not.toMatch(/\n\s*\n|\n {2,}/);
  }
});

test("internal links and files exist", () => {
  const missing = new Set<string>();
  for (const { path, html } of pages) {
    for (const [, url = ""] of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
      const file = `${SITE}${url}`;
      if (!existsSync(file.endsWith("/") ? `${file}index.html` : file)) missing.add(`${path} -> ${url}`);
    }
  }
  expect([...missing]).toEqual([]);
  expect(existsSync(`${SITE}/.well-known/security.txt`)).toBe(true);
  expect(existsSync(`${SITE}/tools`)).toBe(false);
});

test("the archive photo is requested only when the visitor gets close", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto("/courses/phishing-operations/", { waitUntil: "networkidle" });
  expect(requested.filter((url) => url.includes("switchboard"))).toEqual([]);
  const photo = page.locator(".band.closing img");
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
});

test("a visitor finds a course from the catalog", async ({ page }) => {
  await page.goto("/pt/");
  await page.locator(".card").last().click();
  await expect(page).toHaveURL(/\/pt\/courses\/phishing-operations\/$/);
  await expect(page.locator(".rail dl > div")).not.toHaveCount(0);
  await expect(page.locator(".module").first()).toBeVisible();
});

test("the schedule is in chronological order", async ({ page }) => {
  await page.goto("/schedule.html");
  const dates = await page.locator(".schedule tbody .n").allTextContents();
  const keys = dates.map((date) => date.split("/").reverse().join(""));
  expect(keys.length).toBeGreaterThan(0);
  expect(keys).toEqual([...keys].sort());
});

test("the language switch keeps the visitor on the same page", async ({ page, isMobile }) => {
  await page.goto("/courses/phishing-operations/");
  if (isMobile) await page.locator(".menu-btn").click();
  if (!isMobile) await page.locator(".langs-btn").click();
  await page.locator(".langs-list").getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt\/courses\/phishing-operations\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

test("the enrollment panel stays in view on wide screens", async ({ page, isMobile }) => {
  test.skip(isMobile, "On small screens the panel comes before the syllabus.");
  await page.goto("/courses/phishing-operations/");
  await page.locator(".module").nth(4).scrollIntoViewIfNeeded();
  await expect(page.locator(".rail")).toBeInViewport();
});

for (const path of ["/", "/courses/phishing-operations/"]) {
  test(`the header of ${path} collapses once when scrolling slowly`, async ({ page, isMobile }) => {
    test.skip(isMobile, "The mouse wheel is only available on desktop.");
    await page.goto(path);
    const header = page.locator("header.top");
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    await header.evaluate((element) => {
      element.dataset.changes = "0";
      new MutationObserver(() => {
        element.dataset.changes = String(Number(element.dataset.changes) + 1);
      }).observe(element, { attributeFilter: ["class"] });
    });
    await page.mouse.move(600, 400);
    for (let step = 0; step < 15; step += 1) {
      await page.mouse.wheel(0, 3);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(500);
    await expect(header).toHaveClass(/is-scrolled/);
    await expect(header).toHaveAttribute("data-changes", "1");
    expect(await height()).toBe(before);
  });
}

test("the footer lists the courses in the language of the page", async ({ page }) => {
  await page.goto("/pt/schedule.html");
  const courses = page.locator('.site-footer a[href^="/pt/courses/"]');
  await expect(courses).toHaveCount(await page.evaluate(() => new Set([...document.querySelectorAll('.schedule-course a')].map((link) => link.getAttribute("href"))).size));
});

test("the language menu opens by mouse and keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "On small screens the languages are listed in the menu.");
  await page.goto("/pt/");
  const button = page.locator(".langs-btn");
  const list = page.locator(".langs-list");
  await expect(list).toBeHidden();
  await button.click();
  await expect(list).toBeInViewport({ ratio: 1 });
  await expect(list.locator("[aria-current]")).toHaveText("Português");
  await page.mouse.click(300, 500);
  await expect(list).toBeHidden();
  await button.press("Enter");
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();
});

test("the menus open with a transition, unless the visitor prefers less motion", async ({ page, isMobile }) => {
  const panel = page.locator(isMobile ? "#nav-main" : ".langs-list");
  const duration = () => panel.evaluate((element) => Number.parseFloat(getComputedStyle(element).transitionDuration));
  await page.goto("/");
  await page.locator(isMobile ? ".menu-btn" : ".langs-btn").click();
  expect(await duration()).toBeGreaterThan(0.1);
  await expect(panel).toHaveCSS("clip-path", "inset(0px)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await duration()).toBeLessThan(0.001);
});

test("every page only loads its files from this site", ({ isMobile }) => {
  test.skip(isMobile, "The files are the same on every screen.");
  const external = readdirSync("_site", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(html|css)$/.test(file))
    .flatMap((file) => {
      const text = readFileSync(`_site/${file}`, "utf8");
      const tags = text.match(/<(?:script|img|source|video|audio|iframe|embed|object)\b[^>]*>|<link\b[^>]*rel="?(?:stylesheet|preload|modulepreload|icon|preconnect)[^>]*>/gi) ?? [];
      const loads = [...tags.map((tag) => tag.match(/\s(?:src|srcset|poster|href|data)="?(?:https?:)?\/\/[^\s">]+/)?.[0]), ...(text.match(/url\(["']?(?:https?:)?\/\/[^)]+/g) ?? [])];
      return loads.filter(Boolean).map((load) => `${file}: ${load}`);
    });
  expect(external).toEqual([]);
});

test.describe("cookie notice", () => {
  test.use({ consent: null });

  test("Google is only contacted after the visitor accepts, and the choice can be withdrawn", async ({ page, context }) => {
    const google: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("google")) google.push(request.url());
    });
    const notice = page.locator(".cookie-notice");
    const [deny, grant] = [notice.getByRole("button").first(), notice.getByRole("button").last()];
    await page.goto("/pt/");
    await expect(notice).toBeVisible();
    await expect(notice).toBeInViewport({ ratio: 1 });
    await page.mouse.move(20, 20);
    await page.keyboard.press("Tab");
    await page.waitForTimeout(3500);
    expect(google).toEqual([]);

    await deny.click();
    await expect(notice).toBeHidden();
    await page.reload();
    await expect(page.locator(".cookie-settings")).toBeAttached();
    await expect(notice).toBeHidden();

    await page.locator(".cookie-settings").click();
    await expect(notice).toBeVisible();
    await grant.click();
    await expect.poll(() => google.length).toBe(1);

    await context.addCookies([{ name: "_ga", value: "1", domain: new URL(page.url()).hostname, path: "/" }]);
    await page.locator(".cookie-settings").click();
    await deny.click();
    expect((await context.cookies()).map((cookie) => `${cookie.name}=${cookie.value}`)).toEqual(["lesis_consent=denied"]);
  });
});
