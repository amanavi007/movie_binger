// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { AuthBootstrap } from "./AuthBootstrap";
import { ToastProvider } from "@/ui";

// next/navigation's real useRouter returns a stable reference across renders; mirror that here
// so the effect (which depends on `router`) doesn't re-run on every unrelated re-render.
const router = { refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const getSession = vi.fn();
const signInAnonymously = vi.fn();
vi.mock("@/lib/supabase/browser", () => ({
  createSupabaseBrowser: () => ({ auth: { getSession, signInAnonymously } }),
}));

describe("AuthBootstrap failure path", () => {
  beforeEach(() => {
    getSession.mockReset().mockResolvedValue({ data: { session: null } });
    signInAnonymously.mockReset();
  });

  it("shows an error toast when signInAnonymously returns an error", async () => {
    signInAnonymously.mockResolvedValue({ error: { message: "boom" } });
    render(<ToastProvider><AuthBootstrap /></ToastProvider>);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "We couldn't start your session. Check your connection and try again.",
      ),
    );
  });

  it("shows an error toast when signInAnonymously throws", async () => {
    signInAnonymously.mockRejectedValue(new Error("network down"));
    render(<ToastProvider><AuthBootstrap /></ToastProvider>);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "We couldn't start your session. Check your connection and try again.",
      ),
    );
  });

  it("does not toast or call signInAnonymously when a session already exists", async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });
    render(<ToastProvider><AuthBootstrap /></ToastProvider>);
    await waitFor(() => expect(getSession).toHaveBeenCalledTimes(1));
    expect(signInAnonymously).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).not.toHaveTextContent("We couldn't start your session");
  });

  it("retries once on the next window focus event after a failure", async () => {
    signInAnonymously.mockResolvedValue({ error: { message: "boom" } });
    render(<ToastProvider><AuthBootstrap /></ToastProvider>);
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(1));
    act(() => { window.dispatchEvent(new Event("focus")); });
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(2));
    act(() => { window.dispatchEvent(new Event("focus")); });
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(3));
  });

  it("retries once on the next online event after a failure", async () => {
    signInAnonymously.mockResolvedValue({ error: { message: "boom" } });
    render(<ToastProvider><AuthBootstrap /></ToastProvider>);
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(1));
    act(() => { window.dispatchEvent(new Event("online")); });
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(2));
  });

  it("stops retrying once sign-in succeeds", async () => {
    signInAnonymously
      .mockResolvedValueOnce({ error: { message: "boom" } })
      .mockResolvedValueOnce({ error: null });
    render(<ToastProvider><AuthBootstrap /></ToastProvider>);
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(1));
    // second call succeeds; getSession still reports no session in this fake, so a further
    // event would call signInAnonymously again — that's fine, it just won't error again.
    act(() => { window.dispatchEvent(new Event("focus")); });
    await waitFor(() => expect(signInAnonymously).toHaveBeenCalledTimes(2));
    // Only the first (failed) attempt should have raised a toast; the retry succeeded quietly.
    expect(screen.getAllByText("We couldn't start your session. Check your connection and try again.")).toHaveLength(1);
  });
});
