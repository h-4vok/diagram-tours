export type ActiveInteractionContext = "diagram" | "browse" | "diagnostics" | "shortcuts";

export const ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE = "data-active-interaction-context";

export function readActiveInteractionContext(input: {
  isBrowseOpen: boolean;
  isDiagnosticsOpen: boolean;
  isShortcutsOpen: boolean;
}): ActiveInteractionContext {
  if (input.isShortcutsOpen) {
    return "shortcuts";
  }

  return input.isBrowseOpen ? "browse" : readCanvasContext(input.isDiagnosticsOpen);
}

function readCanvasContext(isDiagnosticsOpen: boolean): ActiveInteractionContext {
  return isDiagnosticsOpen ? "diagnostics" : "diagram";
}

export function readActiveInteractionContextFromDocument(
  documentValue: Document
): ActiveInteractionContext {
  const marker = documentValue.querySelector<HTMLElement>(
    `[${ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE}]`
  );
  const contextValue = marker?.getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE);

  return isActiveInteractionContext(contextValue) ? contextValue : "diagram";
}

function isActiveInteractionContext(
  value: string | null | undefined
): value is ActiveInteractionContext {
  return ["diagram", "browse", "diagnostics", "shortcuts"].includes(value ?? "");
}
