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

// jsdom has no EventSource; the live reload tests bring their own.
Object.defineProperty(globalThis, "EventSource", { configurable: true, value: class { close() {} }, writable: true });

afterEach(() => {
  cleanup();
});

/* jsdom has no modal dialogs. */
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
