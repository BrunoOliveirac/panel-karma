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

