import type { Locator, Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

/** The captures of the in-app help, copied into public/aide/captures by the workflow. */
export const AIDE_DIR = path.join(__dirname, "..", "..", "e2e-screenshots", "aide");

type Mark = { target: Locator; label?: string };

/**
 * A capture for the help: what the screen shows at 1440 × 900, with the elements
 * to use framed in the app's primary colour and numbered in the order of the
 * steps. Never fails the flow: a missing element only means no frame for it.
 */
export async function aide(page: Page, name: string, ...marks: (Locator | Mark)[]): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page
    .locator('[data-slot="skeleton"]')
    .first()
    .waitFor({ state: "detached", timeout: 5_000 })
    .catch(() => undefined);

  const items = marks.map((mark, index) =>
    "target" in mark ? { target: mark.target.first(), label: mark.label ?? String(index + 1) } : { target: mark.first(), label: String(index + 1) },
  );
  // Bring the first element into view, then measure them all from there.
  await items[0]?.target.scrollIntoViewIfNeeded({ timeout: 2_000 }).catch(() => undefined);
  const boxes: { x: number; y: number; width: number; height: number; label: string }[] = [];
  for (const { target, label } of items) {
    const box = await target.boundingBox({ timeout: 2_000 }).catch(() => null);
    if (box) boxes.push({ ...box, label });
  }

  await page.evaluate((frames) => {
    // Toasts are passing feedback that would hide what the capture shows.
    const quiet = document.createElement("style");
    quiet.id = "aide-quiet";
    quiet.textContent = "[data-sonner-toaster]{display:none!important}";
    document.head.append(quiet);
    const layer = document.createElement("div");
    layer.id = "aide-annotations";
    layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    for (const frame of frames) {
      const ring = document.createElement("div");
      ring.style.cssText = `position:fixed;left:${frame.x - 4}px;top:${frame.y - 4}px;width:${frame.width + 8}px;height:${frame.height + 8}px;border:3px solid #e11d48;border-radius:8px;box-shadow:0 0 0 4px rgba(225,29,72,.18)`;
      const badge = document.createElement("div");
      badge.textContent = frame.label;
      badge.style.cssText = `position:fixed;left:${Math.max(4, frame.x - 16)}px;top:${Math.max(4, frame.y - 16)}px;min-width:26px;height:26px;padding:0 6px;border-radius:13px;background:#e11d48;color:#fff;font:600 14px/26px system-ui,sans-serif;text-align:center`;
      layer.append(ring, badge);
    }
    document.body.append(layer);
  }, boxes);

  mkdirSync(AIDE_DIR, { recursive: true });
  await page.screenshot({ path: path.join(AIDE_DIR, `${name}.png`) });
  await page.evaluate(() => {
    document.getElementById("aide-annotations")?.remove();
    document.getElementById("aide-quiet")?.remove();
  });
}
