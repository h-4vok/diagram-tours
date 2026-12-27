import type { DiagramElement } from "@diagram-tour/core";

import { type RenderedDiagramElement, setDiagramElementDataset } from "./rendered-element";

export function annotatePacketElements(container: HTMLElement, elements: DiagramElement[]): void {
  const blocks = Array.from(container.querySelectorAll<SVGElement>(".packetBlock"));
  const [packet, ...fields] = elements as [DiagramElement, ...DiagramElement[]];

  if (blocks.length === 0) {
    return;
  }
  setDiagramElementDataset(createPacketFrame(blocks), packet);
  annotateFields(blocks, fields.flatMap((field) => (field.renderMemberIds as string[]).map(() => field)));
}

/** Rectangles carry no ID, so an unexpected count means the order cannot be trusted: highlight no field. */
function annotateFields(blocks: SVGElement[], segments: DiagramElement[]): void {
  if (blocks.length !== segments.length) {
    return;
  }
  blocks.forEach((block, index) => {
    setDiagramElementDataset(block, segments[index]!);
    setDiagramElementDataset(block.nextElementSibling as RenderedDiagramElement, segments[index]!);
  });
}

/** Mermaid has no element for the packet as a whole, so its rows and title are grouped into one. */
function createPacketFrame(blocks: SVGElement[]): SVGElement {
  const frame = document.createElementNS("http://www.w3.org/2000/svg", "g");
  const svg = blocks[0]!.closest("svg") as SVGElement;

  frame.classList.add("packet-frame");
  svg.append(frame);
  frame.append(...new Set(blocks.map((block) => block.parentElement as Element)), ...svg.querySelectorAll(".packetTitle"));

  return frame;
}
