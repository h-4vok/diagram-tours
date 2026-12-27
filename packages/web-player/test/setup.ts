import { cleanup } from "@testing-library/svelte";
import "@testing-library/svelte/vitest";
import { afterEach } from "vitest";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false
  })
});

Element.prototype.scrollIntoView = () => {};

afterEach(() => {
  cleanup();
});
