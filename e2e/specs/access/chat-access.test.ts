import type { Page } from "@playwright/test";
import { expect, test } from "../../fixtures/auth.fixture";

const openChatSmoke = async (page: Page, canStartDirectChat: boolean) => {
  await page.goto("/chat");
  await expect(page.getByTestId("spinner")).toBeHidden();
  await expect(page.getByTestId("chat-tab-active")).toBeVisible();
  await expect(page.getByTestId("chat-tab-history")).toBeVisible();

  if (canStartDirectChat) {
    await expect(page.getByTestId("new-chat-button")).toBeVisible();
  } else {
    await expect(page.getByTestId("new-chat-button")).toHaveCount(0);
  }
};

test("Should open chat as user", async ({ userPage }) => {
  await openChatSmoke(userPage, true);
});

test("Should open chat as member", async ({ memberPage }) => {
  await openChatSmoke(memberPage, true);
});

test("Should open chat as support", async ({ supportPage }) => {
  await openChatSmoke(supportPage, false);
});

test("Should redirect admin away from chat", async ({ adminPage }) => {
  await adminPage.goto("/chat");
  await adminPage.waitForURL("/dashboard");
  await expect(adminPage).toHaveTitle(/Dashboard/);
});

