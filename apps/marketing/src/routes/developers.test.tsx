import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";

async function renderDevelopers() {
  const history = createMemoryHistory({ initialEntries: ["/developers"] });
  const router = createRouter({ routeTree, history });
  const view = render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return { router, unmount: view.unmount };
}

describe("DevelopersPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders all three developer workflow bands with active nav state and evergreen copy", async () => {
    await renderDevelopers();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /informed engineering decisions in your workflow\./i,
      }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Developers — SDR"));

    const primary = within(screen.getByRole("navigation", { name: "Primary" }));
    expect(primary.getByRole("link", { current: "page" })).toHaveAccessibleName("DEVELOPERS");

    expect(
      screen.getByRole("heading", { level: 2, name: "Offline-First Go + Charm CLI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "System Design Records in Git" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Versioned HTTP API" }),
    ).toBeInTheDocument();

    expect(screen.getByText(/sdr get hash-table --lang typescript/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /https:\/\/sdr\.staleco\.app\/api\/v1\/concepts\/hash-table\?lang=typescript/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("concepts:read")).toBeInTheDocument();
    expect(screen.getByText("sdr:read")).toBeInTheDocument();
    expect(screen.getByText("sdr:write")).toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: "Join Waitlist" })).toHaveAttribute(
      "href",
      "#waitlist",
    );
    expect(main).not.toHaveTextContent(/waitlist open/i);
    expect(main).not.toHaveTextContent(/15 data structures|37 patterns|61 constraints/i);
  });

  it("copies CLI and HTTP snippets without leading shell prompts", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await renderDevelopers();

    fireEvent.click(screen.getByRole("button", { name: /copy terminal/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(writeText.mock.calls[0]?.[0]).toMatch(/^sdr browse\nsdr get hash-table/);
    expect(writeText.mock.calls[0]?.[0]).not.toMatch(/^\$/m);
  });
});
