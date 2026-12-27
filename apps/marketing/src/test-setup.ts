import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { afterAll, afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

afterAll(() => {
  ScrollTrigger.disable();
});

Object.defineProperty(window, "scrollTo", {
  value: () => {},
  writable: true,
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});
