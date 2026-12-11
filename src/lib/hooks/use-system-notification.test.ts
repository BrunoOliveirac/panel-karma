import { act, cleanup, renderHook } from "@testing-library/react";
import { useSystemNotification } from "./use-system-notification";

class MockNotification {
  static permission: NotificationPermission = "default";
  static requestPermission = jest.fn<Promise<NotificationPermission>, []>();
  static instances: MockNotification[] = [];

  title: string;
  options?: NotificationOptions;
  onclick: ((this: Notification, ev: Event) => unknown) | null = null;
  close = jest.fn();

  constructor(title: string, options?: NotificationOptions) {
    this.title = title;
    this.options = options;
    MockNotification.instances.push(this);
  }
}

describe("useSystemNotification", () => {
  const originalNotification = window.Notification;
  const originalFocus = window.focus;

  beforeEach(() => {
    jest.clearAllMocks();
    MockNotification.permission = "default";
    MockNotification.instances = [];
    MockNotification.requestPermission.mockResolvedValue("granted");
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: MockNotification,
    });
    window.focus = jest.fn();
  });

  afterEach(() => {
    cleanup();
    if (originalNotification === undefined) {
      delete (window as { Notification?: unknown }).Notification;
    } else {
      Object.defineProperty(window, "Notification", {
        configurable: true,
        writable: true,
        value: originalNotification,
      });
    }
    window.focus = originalFocus;
  });

  it("returns unsupported when browser Notification API is unavailable", async () => {
    delete (window as { Notification?: unknown }).Notification;

    const { result } = renderHook(() => useSystemNotification());

    expect(result.current.permission).toBe("unsupported");

    await expect(result.current.requestPermission()).resolves.toBe(
      "unsupported",
    );
    await expect(result.current.notify("Hello")).resolves.toBeNull();
  });

  it("reads initial permission and updates state after requestPermission", async () => {
    MockNotification.permission = "default";
    MockNotification.requestPermission.mockResolvedValue("granted");

    const { result } = renderHook(() => useSystemNotification());

    expect(result.current.permission).toBe("default");

    let nextPermission: string | undefined;

    await act(async () => {
      nextPermission = await result.current.requestPermission();
    });

    expect(MockNotification.requestPermission).toHaveBeenCalledTimes(1);
    expect(nextPermission).toBe("granted");
    expect(result.current.permission).toBe("granted");
  });

  it("returns current Notification.permission when requestPermission throws", async () => {
    MockNotification.permission = "denied";
    MockNotification.requestPermission.mockRejectedValue(
      new Error("blocked"),
    );

    const { result } = renderHook(() => useSystemNotification());

    await expect(result.current.requestPermission()).resolves.toBe("denied");
  });

  it("requests permission automatically when permission is default and creates a notification", async () => {
    MockNotification.permission = "default";
    MockNotification.requestPermission.mockResolvedValue("granted");

    const onClick = jest.fn();
    const { result } = renderHook(() => useSystemNotification());

    let instance: Notification | null = null;

    await act(async () => {
      instance = await result.current.notify(
        "Maria",
        { body: "Olá!", tag: "chat-1" },
        onClick,
      );
    });

    expect(MockNotification.requestPermission).toHaveBeenCalledTimes(1);
    expect(instance).not.toBeNull();
    expect(MockNotification.instances).toHaveLength(1);
    expect(MockNotification.instances[0].title).toBe("Maria");
    expect(MockNotification.instances[0].options).toEqual({
      body: "Olá!",
      tag: "chat-1",
    });

    MockNotification.instances[0].onclick?.call(
      instance as unknown as Notification,
      new Event("click"),
    );

    expect(window.focus).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(MockNotification.instances[0].close).toHaveBeenCalledTimes(1);
  });

  it("returns null without creating a notification when permission is denied", async () => {
    MockNotification.permission = "denied";

    const { result } = renderHook(() => useSystemNotification());

    let instance: Notification | null = null;

    await act(async () => {
      instance = await result.current.notify("Maria", { body: "Olá!" });
    });

    expect(MockNotification.requestPermission).not.toHaveBeenCalled();
    expect(instance).toBeNull();
    expect(MockNotification.instances).toHaveLength(0);
  });

  it("returns null when the Notification constructor throws", async () => {
    class ThrowingNotification {
      static permission: NotificationPermission = "granted";
      static requestPermission = jest.fn();

      constructor() {
        throw new Error("Illegal constructor");
      }
    }

    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: ThrowingNotification,
    });

    const { result } = renderHook(() => useSystemNotification());

    await expect(
      result.current.notify("Maria", { body: "Olá!" }),
    ).resolves.toBeNull();
  });
});

