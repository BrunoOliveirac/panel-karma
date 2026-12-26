/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const cookieMap = new Map<string, { value: string }>();

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    get: (name: string) => cookieMap.get(name),
  })),
}));

describe("proxy", () => {
  beforeEach(() => {
    cookieMap.clear();
  });

  it("redirects unauthenticated users away from protected routes", async () => {
    const response = await proxy(new NextRequest("http://localhost/clients"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it("allows unauthenticated access to login and register", async () => {
    const response = await proxy(new NextRequest("http://localhost/login"));

    expect(response.headers.get("location")).toBeNull();
  });

  it("sends authenticated users away from auth routes", async () => {
    cookieMap.set("access_token", { value: "jwt-token" });
    const response = await proxy(new NextRequest("http://localhost/register"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/");
  });

  it("lets users through protected routes when only refresh_token is present", async () => {
    cookieMap.set("refresh_token", { value: "refresh-opaque" });
    const response = await proxy(new NextRequest("http://localhost/clients"));

    expect(response.headers.get("location")).toBeNull();
  });
});
