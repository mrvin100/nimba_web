import { expect, test } from "@playwright/test";

/** The help opens without a session and its search finds the pages. */
test.describe("Aide · pages et recherche", () => {
  test("ouvre l'aide sans être connecté", async ({ page }) => {
    await page.goto("/aide");
    await expect(page.getByRole("heading", { name: "Bienvenue dans l’aide de Nimba" })).toBeVisible();
    await page.goto("/aide/cautions");
    await expect(page.getByRole("heading", { name: "Cautions de A à Z" })).toBeVisible();
  });

  test("trouve une page par la recherche", async ({ request }) => {
    const response = await request.get("/aide-recherche?query=prorogation");
    expect(response.ok()).toBeTruthy();
    const results = (await response.json()) as { url: string }[];
    expect(results.some((result) => result.url.startsWith("/aide/cautions"))).toBeTruthy();
  });
});
