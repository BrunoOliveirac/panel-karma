import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import "@testing-library/jest-dom";

import { configure } from "@testing-library/dom";
import {
  clearMockLoggedUser,
  getMockLoggedUser,
  setMockLoggedUser,
} from "@/lib/mocks/logged-user.mock";

configure({
  testIdAttribute: "data-slot",
});

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({
    alt,
    src,
    onClick,
  }: {
    alt: string;
    src: string;
    onClick?: () => void;
  }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const React = require("react");
    return React.createElement("img", { alt, src, onClick });
  },
}));

function defaultUseAuth() {
  const user = getMockLoggedUser();
  return {
    data: user
      ? {
          locale: "en" as const,
          user,
        }
      : undefined,
    isLoading: false,
    isError: false,
    isSuccess: Boolean(user),
    refetch: jest.fn(),
  };
}

function defaultUseAuthSession() {
  return {
    ...defaultUseAuth(),
    sessionExpired: false,
    acknowledgeSessionExpired: jest.fn(),
  };
}

/**
 * Auth reads from React Query cache (`["auth"]`).
 * Components that call `useAuth`, `useCurrentUser`, or `useAuthSession`
 * get a stable session mock backed by `setMockLoggedUser` / `clearMockLoggedUser`.
 */
jest.mock("@/lib/hooks/use-auth", () => ({
  useAuth: jest.fn(() => defaultUseAuth()),
  useCurrentUser: jest.fn(() => getMockLoggedUser()),
  useAuthSession: jest.fn(() => defaultUseAuthSession()),
}));

beforeEach(() => {
  setMockLoggedUser();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const authMock = require("@/lib/hooks/use-auth");

  if (typeof authMock.useAuth?.mockReset === "function") {
    authMock.useAuth.mockReset();
    authMock.useAuth.mockImplementation(() => defaultUseAuth());
  }

  if (typeof authMock.useCurrentUser?.mockReset === "function") {
    authMock.useCurrentUser.mockReset();
    authMock.useCurrentUser.mockImplementation(() => getMockLoggedUser());
  }

  if (typeof authMock.useAuthSession?.mockReset === "function") {
    authMock.useAuthSession.mockReset();
    authMock.useAuthSession.mockImplementation(() => defaultUseAuthSession());
  }
});

afterEach(() => {
  clearMockLoggedUser();
});
