import { render } from "@testing-library/react";
import NotificationBadge from "./notification-badge";

describe("NotificationBadge", () => {
  it("renders nothing when count is zero or negative", () => {
    const { container: zeroContainer } = render(
      <NotificationBadge count={0} />,
    );
    const { container: negativeContainer } = render(
      <NotificationBadge count={-3} />,
    );

    expect(zeroContainer.firstChild).toBeNull();
    expect(negativeContainer.firstChild).toBeNull();
  });

  it("renders the exact count when within the max limit", () => {
    const { container } = render(
      <NotificationBadge count={7} data-slot="chat-unread-badge" />,
    );
    const badge = container.querySelector('[data-slot="chat-unread-badge"]');

    expect(badge).not.toBeNull();
    expect(badge?.textContent).toBe("7");
  });

  it("caps values above max with a plus suffix", () => {
    const { container } = render(<NotificationBadge count={120} />);
    const badge = container.querySelector('[data-slot="notification-badge"]');

    expect(badge?.textContent).toBe("99+");
  });

  it("supports a custom max value and className", () => {
    const { container } = render(
      <NotificationBadge count={12} max={9} className="absolute -top-1" />,
    );
    const badge = container.querySelector('[data-slot="notification-badge"]');

    expect(badge?.textContent).toBe("9+");
    expect(badge?.className).toContain("absolute");
    expect(badge?.className).toContain("-top-1");
  });
});

