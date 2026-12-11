import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import UserNotification from "./user-notification";

const requestPermissionMock = jest.fn();
const refreshNotificationsMock = jest.fn();
const markNotificationReadLocallyMock = jest.fn();
const markAllNotificationsReadLocallyMock = jest.fn();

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

jest.mock("@/lib/hooks/use-notification-stream", () => ({
  useNotificationStream: () => ({
    notificationsPromise: Promise.resolve({
      notifications: [],
      hasUnreadNotifications: mockHasUnread,
    }),
    refreshNotifications: refreshNotificationsMock,
    markNotificationReadLocally: markNotificationReadLocallyMock,
    markAllNotificationsReadLocally: markAllNotificationsReadLocallyMock,
  }),
  withLocalReadState: (data: {
    notifications: unknown[];
    hasUnreadNotifications: boolean;
  }) => data,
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
  });

  afterEach(() => {
    cleanup();
  });

  it("requests desktop notification permission when clicking the bell with default permission", async () => {
    await act(async () => {
      render(<UserNotification />);
    });

    fireEvent.click(screen.getByRole("button"));

    expect(requestPermissionMock).toHaveBeenCalledTimes(1);
  });

  it("does not request permission again when permission is already granted or denied", async () => {
    mockPermission = "granted";

    await act(async () => {
      render(<UserNotification />);
    });

    fireEvent.click(screen.getByRole("button"));

    expect(requestPermissionMock).not.toHaveBeenCalled();

    cleanup();
    mockPermission = "denied";

    await act(async () => {
      render(<UserNotification />);
    });

    fireEvent.click(screen.getByRole("button"));

    expect(requestPermissionMock).not.toHaveBeenCalled();
  });

  it("renders the unread dot when there are unread notifications", async () => {
    mockHasUnread = true;

    await act(async () => {
      render(<UserNotification />);
    });

    const button = screen.getByRole("button");

    expect(button.querySelector("span")).toBeInTheDocument();
  });
});

