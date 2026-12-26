import type { Page } from "@playwright/test";

/**
 * The Next.js dev overlay sits in the bottom corner and intercepts
 * clicks on sidebar actions such as logout.
 */
export async function disableNextOverlay(page: Page) {
  await page.addInitScript(() => {
    const hideOverlay = () => {
      if (document.getElementById("pw-hide-nextjs-portal")) return;

      const style = document.createElement("style");
      style.id = "pw-hide-nextjs-portal";
      style.textContent =
        "nextjs-portal { display: none !important; pointer-events: none !important; }";
      (document.head ?? document.documentElement)?.appendChild(style);
    };

    if (document.head || document.documentElement) {
      hideOverlay();
    } else {
      document.addEventListener("DOMContentLoaded", hideOverlay, {
        once: true,
      });
    }
  });
}
