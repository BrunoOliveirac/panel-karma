import { renderWithProviders } from "@/lib/mocks/render-with-providers.mock";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import UserNotification from "./user-notification";

const requestPermissionMock = jest.fn();
const getLatestNotificationsMock = jest.fn();

let mockPermission: NotificationPermission | "unsupported" = "default";
let mockHasUnread = false;

jest.mock("next-intl", () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      rich: (key: string) => key,
    }),
  useFormatter: () => ({
    relativeTime: () => "just now",
  }),
  useNow: () => new Date("2026-08-28T15:00:00.000Z"),
}));

jest.mock("@/lib/services/notification.service", () => ({
  NotificationService: jest.fn().mockImplementation(() => ({
    getLatestNotifications: (...args: unknown[]) =>
      getLatestNotificationsMock(...args),
    markNotificationAsRead: jest.fn(),
    markAllNotificationsAsRead: jest.fn(),
    deleteNotification: jest.fn(),
  })),
}));

jest.mock("@/lib/hooks/use-notification-stream", () => ({
  useNotificationStream: () => ({
    refreshNotifications: jest.fn(),
    subscribeToStreamNotification: jest.fn(() => jest.fn()),
  }),
}));

jest.mock("@/lib/hooks/use-desktop-notifications", () => ({
  useDesktopNotifications: () => ({
    permission: mockPermission,
    requestPermission: requestPermissionMock,
  }),
}));

describe("UserNotification", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPermission = "default";
    mockHasUnread = false;
    getLatestNotificationsMock.mockImplementation(() =>
      Promise.resolve({
        notifications: [],
        hasUnreadNotifications: mockHasUnread,
      }),
    );
  });

  afterEach(() => {
    cleanup();
  });

  it("requests desktop notification permission when clicking the bell with default permission", async () => {
    renderWithProviders(<UserNotification />);

    fireEvent.click(screen.getByRole("button"));

    expect(requestPermissionMock).toHaveBeenCalledTimes(1);
  });

  it("does not request permission again when permission is already granted or denied", async () => {
    mockPermission = "granted";

    renderWithProviders(<UserNotification />);

    fireEvent.click(screen.getByRole("button"));

    expect(requestPermissionMock).not.toHaveBeenCalled();

    cleanup();
    mockPermission = "denied";

    renderWithProviders(<UserNotification />);

    fireEvent.click(screen.getByRole("button"));

    expect(requestPermissionMock).not.toHaveBeenCalled();
  });

  it("renders the unread dot when there are unread notifications", async () => {
    mockHasUnread = true;

    renderWithProviders(<UserNotification />);

    await waitFor(() => {
      const button = screen.getByRole("button");
      expect(button.querySelector("span")).toBeInTheDocument();
    });
  });
});
