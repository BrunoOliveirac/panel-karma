import { fireEvent, render, screen } from "@testing-library/react";
import GlobalError from "./global-error";

describe("GlobalError", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders fallback UI with digest and triggers retry", () => {
    const retry = jest.fn();
    const error = Object.assign(new Error("Fatal"), { digest: "digest-99" });

    render(<GlobalError error={error} retry={retry} />, {
      container: document.documentElement,
    });

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Error ID: digest-99")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

