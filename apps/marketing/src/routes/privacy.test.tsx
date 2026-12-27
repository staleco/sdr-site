import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ANALYTICS_PREFERENCE_KEY } from "../lib/analytics/preferences";
import { routeTree } from "../routeTree.gen";

async function visit(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree, history });
  render(<RouterProvider router={router} />);
  return within(await screen.findByRole("article"));
}

describe("launch legal policies", () => {
  afterEach(() => localStorage.clear());

  it.each([
    ["/privacy", "Privacy Policy", "Waitlist and access invitations"],
    ["/terms", "Terms of Service", "Registration and access"],
    ["/cookies", "Cookie Policy", "Account access and security"],
    ["/acceptable-use", "Acceptable Use Policy", "Authorized access"],
  ])("serves %s with launch copy and no consent prompt", async (path, title, topic) => {
    localStorage.setItem(ANALYTICS_PREFERENCE_KEY, "legacy");
    const article = await visit(path);
    expect(article.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    const heading = article.getByRole("heading", { level: 2, name: topic });
    const nav = article.getByRole("navigation", { name: "On this page" });
    const link = within(nav).getAllByRole("link", { name: topic })[0];
    expect(link).toHaveAttribute("href", `#${heading.id}`);
    expect(screen.queryByRole("heading", { name: /allow optional analytics/i })).toBeNull();
    expect(article.queryByRole("button")).toBeNull();
    expect(
      article.queryByText(/reply to|replying to|Privacy & preferences|SDR Accounts/i),
    ).toBeNull();
    for (const supportLink of article.getAllByRole("link", { name: "support@sdr.staleco.com" })) {
      expect(supportLink).toHaveAttribute("href", "mailto:support@sdr.staleco.com");
    }
    if (path !== "/cookies") {
      expect(article.getByRole("link", { name: "hello@sdr.staleco.com" })).toHaveAttribute(
        "href",
        "mailto:hello@sdr.staleco.com",
      );
    }
    expect(localStorage.getItem(ANALYTICS_PREFERENCE_KEY)).toBe("legacy");
  });

  it("navigates between the published launch policies and describes actual storage and deletion", async () => {
    const article = await visit("/privacy");
    expect(article.getByText(/verification links expire 24 hours/i)).toBeInTheDocument();
    expect(article.getByText(/seven days after your last accepted request/i)).toBeInTheDocument();
    expect(article.getByText(/deleting your sdr workspace/i)).toBeInTheDocument();
    const nav = article.getByRole("navigation", { name: "Legal" });
    fireEvent.click(within(nav).getByRole("link", { name: "Cookies" }));
    expect(await screen.findByRole("heading", { name: "Cookie Policy" })).toBeInTheDocument();
    expect(screen.getByText(/sdr-theme/)).toBeInTheDocument();
    expect(screen.getByText(/we do not use analytics cookies/i)).toBeInTheDocument();
    expect(screen.getByText(/up to 90 days/i)).toBeInTheDocument();

    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Legal" })).getByRole("link", {
        name: "Acceptable Use",
      }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Acceptable Use Policy" }),
    ).toBeInTheDocument();
  });
});
