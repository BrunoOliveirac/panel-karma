import { UserTypeEnum } from "../enums/user-type.enum";
import { Notification } from "../models/notification";
import {
  formatNotificationPlainText,
  getNotificationIntlParams,
} from "./notification-content";

const mockUser = {
  id: "u1",
  name: "Alice",
  email: "alice@email.com",
  type: UserTypeEnum.USER,
  active: true,
  createdAt: "2026-08-01T10:00:00.000Z",
};

const mockSupport = {
  id: "s1",
  name: "Bob Support",
  email: "bob@email.com",
  type: UserTypeEnum.SUPPORT,
  active: true,
  createdAt: "2026-08-01T10:00:00.000Z",
};

function buildNotification(overrides: Partial<Notification>): Notification {
  return {
    id: "n1",
    active: true,
    createdAt: "2026-08-28T10:00:00.000Z",
    user: mockUser,
    actor: mockSupport,
    code: "ticket_accepted",
    type: "ticket",
    read: false,
    referenceId: "t1",
    referenceLabel: "Printer issue",
    ...overrides,
  };
}

describe("getNotificationIntlParams", () => {
  it("maps user link and unlink notifications", () => {
    expect(
      getNotificationIntlParams(
        buildNotification({
          code: "linked_by_user",
          type: "user",
          referenceLabel: "Alice",
        }),
      ),
    ).toEqual({ name: "Alice" });

    expect(
      getNotificationIntlParams(
        buildNotification({
          code: "unlinked_by_user",
          type: "user",
          referenceLabel: "Alice",
        }),
      ),
    ).toEqual({ name: "Alice" });
  });

  it("maps project link notifications", () => {
    expect(
      getNotificationIntlParams(
        buildNotification({
          code: "linked_to_project",
          type: "project",
          referenceLabel: "Karma",
          actor: mockUser,
        }),
      ),
    ).toEqual({ project: "Karma", name: "Alice" });
  });

  it.each([
    "ticket_accepted",
    "ticket_resolved",
    "ticket_cancelled",
    "ticket_resolved_by_user",
    "ticket_cancelled_by_user",
  ])("maps %s notifications with ticket title and actor name", (code) => {
    expect(getNotificationIntlParams(buildNotification({ code }))).toEqual({
      ticket: "Printer issue",
      name: "Bob Support",
    });
  });

  it("returns empty params for unknown codes", () => {
    expect(
      getNotificationIntlParams(buildNotification({ code: "unknown_code" })),
    ).toEqual({});
  });
});

describe("formatNotificationPlainText", () => {
  it("formats a notification to plain text stripping markup tags", () => {
    const t = {
      markup: jest.fn(
        (_key: string, values?: Record<string, unknown>) =>
          `Your request <strong>${values?.ticket}</strong> was accepted by <strong>${values?.name}</strong>.`,
      ),
    };

    expect(
      formatNotificationPlainText(
        t,
        buildNotification({ code: "ticket_accepted" }),
      ),
    ).toBe("Your request Printer issue was accepted by Bob Support.");
  });
});

