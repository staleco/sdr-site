import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { afterEach, expect, it, vi } from "vitest";
import { stopTestAnimations } from "./test-setup";

afterEach(() => {
  stopTestAnimations();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("binds GSAP selectors to the current isolated test document", () => {
  expect(gsap.utils.toArray("body")[0]).toBe(document.body);
});

it("cancels ScrollTrigger polling and prevents GSAP ticks after teardown", () => {
  stopTestAnimations();
  vi.useFakeTimers();

  const setInterval = vi.spyOn(globalThis, "setInterval");
  const clearInterval = vi.spyOn(globalThis, "clearInterval");
  const onTick = vi.fn();
  gsap.ticker.add(onTick);
  try {
    ScrollTrigger.enable();
    const pollingTimer = setInterval.mock.results.find((result) => result.type === "return")?.value;
    expect(pollingTimer).toBeDefined();

    stopTestAnimations();

    expect(clearInterval).toHaveBeenCalledWith(pollingTimer);
    onTick.mockClear();
    vi.advanceTimersByTime(1000);
    expect(onTick).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    gsap.ticker.remove(onTick);
  }
});
