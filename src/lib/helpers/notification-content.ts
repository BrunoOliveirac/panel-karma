import { Notification } from "../models/notification";

/**
 * Map a notification record into the interpolation params expected by its i18n key.
 * @param notification - Notification to format.
 * @returns Key-value params for next-intl rich formatting.
 */
export function getNotificationIntlParams(
  notification: Notification,
): Record<string, string> {
  switch (notification.code) {
    case "linked_by_user":
    case "unlinked_by_user":
      return { name: notification.referenceLabel ?? "" };

    case "linked_to_project":
      return {
        project: notification.referenceLabel ?? "",
        name: notification.actor?.name ?? "",
      };

    case "ticket_accepted":
    case "ticket_resolved":
    case "ticket_cancelled":
    case "ticket_resolved_by_user":
    case "ticket_cancelled_by_user":
      return {
        ticket: notification.referenceLabel ?? "",
        name: notification.actor?.name ?? "",
      };

    default:
      return {};
  }
}

type MarkupTranslator = {
  markup: (
    key: string,
    values?: Record<string, string | ((chunks: string) => string)>,
  ) => string;
};

/**
 * Format a system notification into plain text suitable for OS desktop notifications.
 * @param t - Next-intl translator scoped to the "notifications" namespace.
 * @param notification - Notification record to format.
 * @returns Plain-text notification message with markup stripped.
 */
export function formatNotificationPlainText(
  t: MarkupTranslator,
  notification: Notification,
): string {
  const formatted = t.markup(notification.code, {
    ...getNotificationIntlParams(notification),
    strong: (chunks) => chunks,
  });

  return formatted.replace(/<[^>]+>/g, "").trim();
}

