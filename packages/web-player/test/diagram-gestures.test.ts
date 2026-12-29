import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attachDiagramGestures, zoomDiagramAtPoint } from "../src/lib/diagram-gestures";

describe("diagram-gestures", () => {
  let container: HTMLDivElement;
  let node: HTMLButtonElement;
  let detach: () => void;
  const onZoom = vi.fn();
  const onClick = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement("div");
    node = document.createElement("button");
    container.append(node);
    document.body.append(container);
    Object.defineProperties(container, { clientHeight: { value: 400 }, clientWidth: { value: 600 } });
    container.addEventListener("click", onClick);
    container.scrollLeft = 200;
    container.scrollTop = 100;
    detach = attachDiagramGestures({ container, onZoom });
  });

  afterEach(() => {
    detach();
    container.remove();
  });

  it("joins the wheel events of one frame into a single zoom at the pointer", async () => {
    const event = wheel({ clientX: 40, clientY: 30, ctrlKey: true, deltaY: -50 });

    node.dispatchEvent(event);
    node.dispatchEvent(wheel({ clientX: 41, clientY: 31, deltaY: -50, metaKey: true }));

    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(onZoom).toHaveBeenCalledTimes(1));
    expect(onZoom).toHaveBeenCalledWith({ clientX: 41, clientY: 31, factor: expect.closeTo(Math.exp(0.2)) });
  });

  it("limits one wheel event and reads wheels that count in lines", async () => {
    node.dispatchEvent(wheel({ ctrlKey: true, deltaMode: WheelEvent.DOM_DELTA_LINE, deltaY: 30 }));

    await vi.waitFor(() => expect(onZoom).toHaveBeenCalledTimes(1));
    expect(onZoom).toHaveBeenCalledWith(expect.objectContaining({ factor: expect.closeTo(Math.exp(-0.2)) }));
  });

  it("leaves a plain wheel to the browser", () => {
    const event = wheel({ deltaY: 100 });

    node.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });

  it("drags the diagram and swallows only the click that ends the drag", () => {
    pointer(node, "pointerdown", { clientX: 100, clientY: 100 });
    pointer(window, "pointermove", { clientX: 70, clientY: 140 });

    expect(container.dataset.panning).toBe("true");
    expect([container.scrollLeft, container.scrollTop]).toEqual([230, 60]);

    container.scrollLeft = 500;
    pointer(window, "pointermove", { clientX: 60, clientY: 140 });
    expect(container.scrollLeft).toBe(510);

    pointer(window, "pointerup", {});
    node.click();
    expect(container.dataset.panning).toBeUndefined();
    expect(onClick).not.toHaveBeenCalled();

    node.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("keeps a press that barely moves as a click", () => {
    pointer(node, "pointerdown", { clientX: 100, clientY: 100 });
    pointer(window, "pointermove", { clientX: 102, clientY: 101 });
    pointer(window, "pointerup", {});
    node.click();

    expect(container.scrollLeft).toBe(200);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the right button", { button: 2 }],
    ["touch, which scrolls natively", { pointerType: "touch" }],
    ["the vertical scrollbar", { clientX: 605 }],
    ["the horizontal scrollbar", { clientY: 405 }]
  ])("does not drag with %s", (_name, init) => {
    pointer(container, "pointerdown", init);
    pointer(window, "pointermove", { clientX: 300, clientY: 300 });

    expect([container.scrollLeft, container.scrollTop]).toEqual([200, 100]);
  });

  it("stops the browser from dragging a link and stops listening once detached", () => {
    const dragStart = new Event("dragstart", { bubbles: true, cancelable: true });

    node.dispatchEvent(dragStart);
    expect(dragStart.defaultPrevented).toBe(true);

    pointer(node, "pointerdown", {});
    detach();
    pointer(window, "pointermove", { clientX: 300 });
    expect(container.scrollLeft).toBe(200);
  });

  it("keeps the point under the pointer in place while it zooms", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    svg.dataset.intrinsicWidth = "2000";
    svg.dataset.intrinsicHeight = "1000";
    svg.getBoundingClientRect = () => {
      const scale = Number(svg.dataset.zoomScale ?? 1);

      return new DOMRect(-100, -50, 2000 * scale, 1000 * scale);
    };

    const scale = zoomDiagramAtPoint({
      container,
      gesture: { clientX: 300, clientY: 150, factor: 1.5 },
      scale: 1,
      svg
    });

    expect(scale).toBe(1.5);
    expect([container.scrollLeft, container.scrollTop]).toEqual([400, 200]);
  });
});

function wheel(init: WheelEventInit): WheelEvent {
  return new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
}

function pointer(target: EventTarget, type: string, init: PointerEventInit): void {
  /* This jsdom has no PointerEvent. */
  target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, ...init }), { pointerType: init.pointerType }));
}
