// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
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
