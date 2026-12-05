// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

import { Button } from "../button";

describe("Button", () => {
  it("renders the label it is given", () => {
    render(<Button>Save board</Button>);

    expect(screen.getByRole("button", { name: "Save board" })).toBeInTheDocument();
  });

  it("calls onClick once per click", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Undo</Button>);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("stays inert while disabled", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Zoom out
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Zoom out" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("applies the variant and size classes it is asked for", () => {
    render(
      <Button variant="destructive" size="lg">
        Delete board
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Delete board" });
    expect(button.className).toContain("bg-destructive/10");
    expect(button.className).toContain("h-8");
  });
});
