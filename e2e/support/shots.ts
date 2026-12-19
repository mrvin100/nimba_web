import type { Page, TestInfo } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

/** Every capture of the flows lands here, named by order, actor and step, so the folder reads as the process. */
export const SHOTS_DIR = path.join(__dirname, "..", "..", "e2e-screenshots");

const counters = new Map<string, number>();

/**
 * Full-page capture of the current screen, saved as `NN-actor-step.png` and attached
 * to the report. Waits for the network to settle and for skeletons to disappear so
 * the picture shows the real content.
 */
export async function shot(page: Page, testInfo: TestInfo, actor: string, step: string): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page
    .locator('[data-slot="skeleton"]')
    .first()
    .waitFor({ state: "detached", timeout: 5_000 })
    .catch(() => undefined);
  const prefix = path.basename(testInfo.file).slice(0, 2);
  const counter = (counters.get(prefix) ?? 0) + 1;
  counters.set(prefix, counter);
  const name = `${prefix}-${String(counter).padStart(2, "0")}-${actor}-${step}.png`;
  mkdirSync(SHOTS_DIR, { recursive: true });
  const file = path.join(SHOTS_DIR, name);
  await page.screenshot({ path: file, fullPage: true });
  await testInfo.attach(name, { path: file, contentType: "image/png" });
}
