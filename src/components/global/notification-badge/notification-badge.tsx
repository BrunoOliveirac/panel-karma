import { cn } from "@/lib/utils/cn";

export interface NotificationBadgeProps {
  count: number;
  max?: number;
  className?: string;
  "data-slot"?: string;
}

/**
 * Displays a compact numeric notification counter pill.
 * Renders nothing when `count` is less than or equal to zero, and caps values
 * above `max` (default `99`) as `${max}+`.
 *
 * @param props.count Number of unread items to display.
 * @param props.max Maximum count displayed before truncating with a `+` suffix.
 * @param props.className Optional classes merged into the badge element.
 * @param props.data-slot Optional `data-slot` attribute for testing and styling hooks.
 */
export default function NotificationBadge({
  count,
  max = 99,
  className,
  "data-slot": dataSlot = "notification-badge",
}: NotificationBadgeProps) {
  if (count <= 0) return null;

  const label = count > max ? `${max}+` : count;

  return (
    <span
      data-slot={dataSlot}
      className={cn(
        "inline-flex min-w-4.5 h-4.5 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground",
        className,
      )}
    >
      {label}
    </span>
  );
}

