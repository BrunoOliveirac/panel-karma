import { fireEvent, render, screen } from "@testing-library/react";
import ProtectedError from "./error";

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

describe("ProtectedError", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders error UI and invokes retry when clicking try again", () => {
    const retry = jest.fn();
    const error = Object.assign(new Error("Boom"), { digest: "err-123" });

    render(<ProtectedError error={error} retry={retry} />);

    expect(screen.getByText("error_title")).toBeInTheDocument();
    expect(screen.getByText("err-123")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "try_again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("falls back to reset when retry is not provided", () => {
    const reset = jest.fn();

    render(<ProtectedError error={new Error("Boom")} reset={reset} />);

    fireEvent.click(screen.getByRole("button", { name: "try_again" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
