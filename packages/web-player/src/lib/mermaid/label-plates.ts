import { setAuxiliaryDiagramElementDataset } from "./rendered-element";
import { readSvgBox } from "./svg-geometry";

const PLATED_LABEL_SELECTOR = [
  'text[data-diagram-element-kind="message"]',
  'text[data-diagram-element-kind="relationship"]',
  "text.fragment-condition[data-diagram-element-id]",
  ".node-labels text[data-diagram-element-id]"
].join(", ");
const PLATE_PADDING_X = 8;
const PLATE_PADDING_Y = 4;

/* SVG text has no background, so each connector label gets a plate that CSS shows while it is focused. */
export function addLabelPlates(container: HTMLElement): void {
  container.querySelectorAll<SVGTextElement>(PLATED_LABEL_SELECTOR).forEach(addLabelPlate);
}

function addLabelPlate(label: SVGTextElement): void {
  const box = readSvgBox(label);

  if (box === null) {
    return;
  }

  const plate = document.createElementNS("http://www.w3.org/2000/svg", "rect");

  plate.classList.add("label-plate");
  plate.setAttribute("x", String(box.left - PLATE_PADDING_X));
  plate.setAttribute("y", String(box.top - PLATE_PADDING_Y));
  plate.setAttribute("width", String(box.width + PLATE_PADDING_X * 2));
  plate.setAttribute("height", String(box.height + PLATE_PADDING_Y * 2));
  plate.dataset.diagramElementId = label.dataset.diagramElementId;
  setAuxiliaryDiagramElementDataset(plate);
  readFirstLabelPart(label).before(plate);
}

/* C4 splits a label into lines, and the plate of the second line must not cover the first one. */
function readFirstLabelPart(label: SVGTextElement): Element {
  const previous = label.previousElementSibling;

  return previous !== null && isSameLabel(previous as SVGElement, label) ? previous : label;
}

function isSameLabel(previous: SVGElement, label: SVGTextElement): boolean {
  return previous.nodeName === "text" && previous.dataset.diagramElementId === label.dataset.diagramElementId;
}
