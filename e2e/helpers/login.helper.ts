import { UserRouteMap, UserTypeEnum } from "@/lib/enums/user-type.enum";
import type { Page, Response } from "@playwright/test";

interface LoginParams {
  page: Page;
  email: string;
  password: string;
  type: UserTypeEnum;
}

function isAuthResponse(response: Response) {
  const url = response.url();
  return (
    (url.includes("/api/login") || url.includes("/api/register")) &&
    response.request().method() === "POST"
  );
}

/**
 * After login/register the BFF stores HttpOnly `access_token` and `refresh_token`
 * cookies, then the protected layout hydrates `/profile` on the server and
 * redirects by user type. Start listening before the submit click to avoid
 * missing a fast response.
 */
export async function waitForAuthBootstrap(
  page: Page,
  type: UserTypeEnum,
  submit: () => Promise<void>,
) {
  const authResponsePromise = page.waitForResponse(isAuthResponse);
  await submit();
  const authResponse = await authResponsePromise;

  if (!authResponse.ok()) {
    throw new Error(
      `Auth request failed: ${authResponse.request().method()} ${authResponse.url()} returned ${authResponse.status()}`,
    );
  }

  await page.waitForURL(UserRouteMap.get(type)!);
}

export async function login({ page, type, email, password }: LoginParams) {
  await page.goto("/login");
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);

  await waitForAuthBootstrap(page, type, async () => {
    await page.getByTestId("login-submit").click();
  });
}
