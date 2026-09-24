// @vitest-environment jsdom
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sheet, ToastProvider, useToast } from "./index";

describe("Sheet", () => {
  it("renders a labelled modal dialog and closes on Escape and backdrop", async () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="Trailer"><p>video</p></Sheet>);
    const dialog = screen.getByRole("dialog", { name: "Trailer" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByTestId("sheet-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("renders nothing when closed", () => {
    render(<Sheet open={false} onClose={() => {}} title="X">hidden</Sheet>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("focuses the first focusable element on open, or the panel if there is none", async () => {
    render(<Sheet open onClose={() => {}} title="Trailer"><p>video</p></Sheet>);
    // The only focusable element in the header/children is the Close button.
    await waitFor(() => expect(screen.getByRole("button", { name: "Close" })).toHaveFocus());
  });

  it("traps Tab and Shift+Tab inside the panel", async () => {
    render(
      <Sheet open onClose={() => {}} title="Trailer">
        <button>First</button>
        <button>Second</button>
      </Sheet>,
    );
    const close = screen.getByRole("button", { name: "Close" });
    const first = screen.getByRole("button", { name: "First" });
    const second = screen.getByRole("button", { name: "Second" });

    await waitFor(() => expect(close).toHaveFocus());

    // Shift+Tab from the first focusable element wraps to the last.
    await userEvent.tab({ shift: true });
    expect(second).toHaveFocus();

    // Tab from the last focusable element wraps back to the first.
    await userEvent.tab();
    expect(close).toHaveFocus();

    // Tab moves forward normally within the panel otherwise.
    await userEvent.tab();
    expect(first).toHaveFocus();
  });

  it("restores focus to the previously focused element on close", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button onClick={() => setOpen(true)}>Open</button>
          <Sheet open={open} onClose={() => setOpen(false)} title="Trailer">
            <button>Inside</button>
          </Sheet>
        </div>
      );
    }
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Close" })).toHaveFocus());

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe("Toast", () => {
  function Trigger() {
    const { show } = useToast();
    return <button onClick={() => show({ kind: "error", message: "Sync failed" })}>fire</button>;
  }

  it("announces toasts politely and auto-dismisses after 4s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<ToastProvider><Trigger /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "fire" }));
    expect(screen.getByRole("status")).toHaveTextContent("Sync failed");
    act(() => { vi.advanceTimersByTime(4100); });
    expect(screen.getByRole("status")).not.toHaveTextContent("Sync failed");
    vi.useRealTimers();
  });
});
