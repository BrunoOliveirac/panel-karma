import { expect, test } from "../../fixtures/auth.fixture";

test("Should keep an authenticated user off login", async ({ userPage }) => {
  await userPage.goto("/login");
  await userPage.waitForURL("/home");
  await expect(userPage).toHaveTitle(/Home/);
});

test("Should transparently refresh and rotate cookies when access_token is missing", async ({
  userPage,
}) => {
  await expect(userPage).toHaveURL("/home");

  const beforeCookies = await userPage.context().cookies();
  const previousRefresh = beforeCookies.find(
    (c) => c.name === "refresh_token",
  )?.value;

  expect(previousRefresh).toBeTruthy();

  await userPage.context().clearCookies({ name: "access_token" });

  const profileResponse = userPage.waitForResponse(
    (response) =>
      response.url().includes("/api/backend/profile") &&
      response.request().method() === "GET" &&
      response.ok(),
  );

  await userPage.reload();
  await profileResponse;

  await expect(userPage).toHaveURL("/home");
  await expect(userPage).toHaveTitle(/Home/);

  const afterCookies = await userPage.context().cookies();
  const renewedAccess = afterCookies.find((c) => c.name === "access_token");
  const rotatedRefresh = afterCookies.find((c) => c.name === "refresh_token");

  expect(renewedAccess?.value).toBeTruthy();
  expect(renewedAccess?.httpOnly).toBe(true);
  expect(rotatedRefresh?.value).toBeTruthy();
  expect(rotatedRefresh?.value).not.toBe(previousRefresh);
});

test("Should log out, clear auth cookies, and block protected routes", async ({
  userPage,
}) => {
  await expect(userPage).toHaveURL("/home");

  const logoutResponse = userPage.waitForResponse(
    (response) =>
      response.url().includes("/api/logout") &&
      response.request().method() === "POST",
  );

  await userPage.getByTestId("logout").click();
  expect((await logoutResponse).ok()).toBeTruthy();

  await expect(userPage).toHaveURL(/\/login$/);
  await expect(userPage.getByTestId("login-title")).toBeVisible();

  const cookies = await userPage.context().cookies();
  expect(cookies.find((c) => c.name === "access_token")).toBeUndefined();
  expect(cookies.find((c) => c.name === "refresh_token")).toBeUndefined();

  await userPage.goto("/home");
  await expect(userPage).toHaveURL(/\/login$/);
  await expect(userPage.getByTestId("login-title")).toBeVisible();
});
