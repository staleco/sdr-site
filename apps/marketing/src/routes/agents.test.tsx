import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";

async function renderAgents() {
  const history = createMemoryHistory({ initialEntries: ["/agents"] });
  const router = createRouter({ routeTree, history });
  const view = render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return { router, unmount: view.unmount };
}

describe("AgentsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders the MCP bridge, transport, tool surface, and guardrails with active nav state", async () => {
    await renderAgents();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /grounded design context for coding agents\./i,
      }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("AI Agents — SDR"));

    const primary = within(screen.getByRole("navigation", { name: "Primary" }));
    expect(primary.getByRole("link", { current: "page" })).toHaveAccessibleName("AGENTS");

    expect(
      screen.getByRole("img", { name: /ai agent to sdr record via scoped mcp spec to code/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Scoped MCP Server" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Structured Agent Tools" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Built for Autonomous Loops" }),
    ).toBeInTheDocument();

    expect(screen.getByText(/https:\/\/sdr\.staleco\.app\/mcp/)).toBeInTheDocument();
    expect(screen.getByText("mcp:connect")).toBeInTheDocument();
    expect(screen.getByText("search_catalog")).toBeInTheDocument();
    expect(screen.getByText("analyze_design")).toBeInTheDocument();
    expect(screen.getByText("generate_sdr")).toBeInTheDocument();
    expect(screen.getByText("validate_sdr")).toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: "Join Waitlist" })).toHaveAttribute(
      "href",
      "#waitlist",
    );
    expect(main).not.toHaveTextContent(/waitlist open/i);
    expect(main).not.toHaveTextContent(/11 \+ 6|17 tools|15 data structures/i);
  });

  it("copies the MCP client configuration JSON", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await renderAgents();

    fireEvent.click(screen.getByRole("button", { name: /copy mcp client configuration/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(writeText.mock.calls[0]?.[0]).toContain('"url": "https://sdr.staleco.app/mcp"');
  });
});
