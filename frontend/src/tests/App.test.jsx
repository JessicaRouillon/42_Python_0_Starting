import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../App.jsx";

describe("App", () => {
  it("renders the initial application shell", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { name: /find a connection/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /create account/i }),
    ).toBeInTheDocument();
  });
});
