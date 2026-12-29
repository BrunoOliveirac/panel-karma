import { render, screen } from "@testing-library/react";
import NotFound from "./not-found";

jest.mock("next-intl/server", () => ({
  getTranslations: jest.fn(async () => (key: string) => key),
}));

describe("NotFound", () => {
  it("renders 404 message and link back to home", async () => {
    const element = await NotFound();
    render(element);

    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByText("not_found_title")).toBeInTheDocument();
    expect(screen.getByText("not_found_description")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "back_home" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});

