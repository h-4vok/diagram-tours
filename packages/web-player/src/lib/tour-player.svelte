<svelte:options runes={false} />

<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount, tick } from "svelte";
  import { toast } from "svelte-sonner";

  import {
    applyFocusState,
    getMermaidErrorMessage,
    renderMermaidDiagram
  } from "$lib/mermaid-diagram";
  import {
    applySvgZoom,
    canZoomIn,
    canZoomOut,
    createCenteredContentScrollPosition,
    createContentZoomToFitScale,
    createInitialZoomScale,
    createNextZoomScale,
    createPreservedZoomScrollPosition,
    createStepZoomScale,
    DEFAULT_ZOOM_SCALE,
    formatZoomPercentage,
    type DiagramZoomContentBounds
  } from "$lib/diagram-zoom";
  import {
    createDiagramMinimapGeometry,
    MINIMAP_CONNECTOR_SELECTOR,
    MINIMAP_CONTAINER_SELECTOR,
    readDiagramMinimapConnectors,
    readDiagramMinimapMetrics,
    readDiagramMinimapNodeRects,
    type DiagramMinimapGeometry,
    type DiagramMinimapMetrics
  } from "$lib/diagram-minimap";
  import { focusDiagramViewport } from "$lib/diagram-viewport";
  import { createFocusGroup, type FocusGroup } from "$lib/focus-group";
  import { readActiveInteractionContextFromDocument } from "$lib/interaction-context";
  import { createTourPlayer } from "$lib/player-state";
  import { safeStorage } from "$lib/safe-storage";
  import TourColumn from "$lib/tour-column.svelte";
  import { createTourHref, isStaticRuntime } from "$lib/tour-href";
  import TourMinimap from "$lib/tour-minimap.svelte";
  import {
    createNodeStepChoices,
    createDiagramElementStepIndex,
    hasNodeStepMatches,
    readDiagramElementStepMatches,
    type NodeStepChoice
  } from "$lib/tour-step-links";
  import type { ResolvedDiagramTour } from "@diagram-tour/core";

  const COMPACT_BREAKPOINT = 720;
  const COLUMN_STORAGE_KEY = "diagram-tour:column-collapsed";
  /* The player clamps the result, so the ends of the tour need no step count here. */
  const STEP_KEYS = new Map<string, (stepIndex: number) => number>([
    ["ArrowLeft", (stepIndex) => stepIndex - 1],
    ["ArrowRight", (stepIndex) => stepIndex + 1],
    ["End", () => Infinity],
    ["Home", () => 0]
  ]);
  /* Rendered bounds are rounded, so a diagram that was just fitted can measure a hair too large. */
  const FIT_TOLERANCE = 0.02;
  const MINIMAP_SIZE = {
    maxHeight: 122,
    maxWidth: 380
  } as const;
  const NODE_CHOOSER_WIDTH = 320;

  type NodeStepChooser = {
    label: string;
    left: number;
    nodeId: string;
    options: NodeStepChoice[];
    top: number;
  };

  type DiagramNodeElement = HTMLElement | SVGElement;
  const INTERACTIVE_DIAGRAM_ELEMENT_SELECTOR = [
    '[data-diagram-element-id]:not([data-diagram-element-auxiliary="true"])',
    '[data-node-id]:not([data-diagram-element-auxiliary="true"])'
  ].join(", ");
  /* The last entry brings in what no step can focus but still belongs to the picture: titles, axes, notes. */
  const DIAGRAM_FIT_ELEMENT_SELECTOR = [
    "[data-diagram-element-id]",
    "[data-node-id]",
    "[data-connector-role]",
    "svg[data-intrinsic-width] > :is(g, text, rect, path, line)"
  ].join(", ");
  const FOCUSED_ELEMENT_SELECTOR = '[data-focus-state="focused"]:not([data-diagram-element-auxiliary="true"])';

  export let initialStepIndex: number;
  export let selectedSlug: string;
  export let tour: ResolvedDiagramTour;
  const player = createTourPlayer(tour, initialStepIndex);

  let state = player.getState();
  let diagramShell: HTMLDivElement;
  let diagramContainer: HTMLDivElement;
  let diagramContent: HTMLDivElement;
  let diagramError = "";
  let hasRenderedDiagram = false;
  let isCompactViewport = false;
  let isColumnCollapsed = false;
  let minimapGeometry: DiagramMinimapGeometry | null = null;
  let nodeStepChooser: NodeStepChooser | null = null;
  let nodeStepIndex = createDiagramElementStepIndex(tour);
  let previousInitialStepIndex = initialStepIndex;
  let zoomScale = DEFAULT_ZOOM_SCALE;
  let preferredZoomScale = DEFAULT_ZOOM_SCALE;

  function handleWindowKeyDown(event: KeyboardEvent): void {
    if (shouldIgnoreKeyboardNavigation(event)) {
      return;
    }

    const readTargetIndex = STEP_KEYS.get(event.key);

    if (readTargetIndex === undefined) {
      return;
    }

    event.preventDefault();
    void goToStepIndex(readTargetIndex(state.stepIndex));
  }

  async function zoomIn(): Promise<void> {
    await updateZoomScale(createNextZoomScale(zoomScale, "in"));
  }

  async function zoomOut(): Promise<void> {
    await updateZoomScale(createNextZoomScale(zoomScale, "out"));
  }

  async function resetZoom(): Promise<void> {
    await showDiagramAtScale(DEFAULT_ZOOM_SCALE);
  }

  async function fitZoomToView(): Promise<void> {
    const fitScale = readDiagramFitScale();

    if (fitScale !== null) {
      await showDiagramAtScale(fitScale);
    }
  }

  async function showDiagramAtScale(scale: number): Promise<void> {
    const zoomContext = readZoomContext();

    if (zoomContext === null || !applyZoomScaleToSvg(zoomContext.svg, scale)) {
      return;
    }

    setPreferredZoomScale(scale);
    await waitForDiagramLayout();
    centerZoomViewportOnDiagram(zoomContext.context);
  }

  async function syncFocusState(behavior: ScrollBehavior = "smooth"): Promise<void> {
    const focusContext = await readReadyFocusContext();

    if (focusContext === null) {
      return;
    }

    applyFocusState(focusContext);
    showStepInViewport(focusContext, await settleStepZoom(focusContext.focusGroup, behavior));
    updateMinimapGeometry();
  }

  /* After a zoom change the old scroll position means nothing, so the step appears without a smooth pan. */
  async function settleStepZoom(focusGroup: FocusGroup, behavior: ScrollBehavior): Promise<ScrollBehavior> {
    if (!applyStepZoomScale(focusGroup)) {
      return behavior;
    }

    await waitForDiagramLayout();

    return "auto";
  }

  function showStepInViewport(
    focusContext: { container: HTMLDivElement; content: HTMLDivElement; focusGroup: FocusGroup },
    behavior: ScrollBehavior
  ): void {
    if (focusContext.focusGroup.mode === "empty" || isWholeDiagramVisible()) {
      centerZoomViewportOnDiagram(focusContext, behavior);
      return;
    }

    focusDiagramViewport({ behavior, ...focusContext });
  }

  function readDiagramFitScale(): number | null {
    const zoomContext = readZoomContext();

    return zoomContext === null ? null : createFitZoomScale(zoomContext, DIAGRAM_FIT_ELEMENT_SELECTOR);
  }

  function isWholeDiagramVisible(): boolean {
    const fitScale = readDiagramFitScale();

    return fitScale !== null && fitScale >= zoomScale - FIT_TOLERANCE;
  }

  function applyStepZoomScale(focusGroup: FocusGroup): boolean {
    const zoomContext = readZoomContext();

    if (zoomContext === null) {
      return false;
    }

    const nextZoomScale = createStepZoomScale({
      fitScale: createFitZoomScale(zoomContext, readStepFitSelector(focusGroup)),
      isOverview: focusGroup.mode === "empty",
      preferredScale: preferredZoomScale
    });

    return nextZoomScale !== zoomScale && applyNextZoomScale(zoomContext.svg, nextZoomScale);
  }

  function readStepFitSelector(focusGroup: FocusGroup): string {
    return focusGroup.mode === "empty" ? DIAGRAM_FIT_ELEMENT_SELECTOR : FOCUSED_ELEMENT_SELECTOR;
  }

  function setPreferredZoomScale(scale: number): void {
    zoomScale = scale;
    preferredZoomScale = scale;
  }

  async function readReadyFocusContext(): Promise<
    | {
        container: HTMLDivElement;
        content: HTMLDivElement;
        focusGroup: FocusGroup;
      }
    | null
  > {
    if (!hasRenderedDiagram) {
      return null;
    }

    await waitForDiagramLayout();

    return readFocusContext();
  }

  function readFocusContext():
    | {
        container: HTMLDivElement;
        content: HTMLDivElement;
        focusGroup: FocusGroup;
      }
    | null {
    const currentContext = readDiagramContext();

    return currentContext === null
      ? null
      : {
          ...currentContext,
          focusGroup: createFocusGroup(state.focusedElementIds)
        };
  }

  onMount(() => {
    hydrateViewportMode();
    hydrateColumnState();

    const cleanupWindow = attachWindowListeners();
    const cleanupScroll = attachDiagramScrollListener();
    const cleanupResizeObserver = attachDiagramResizeObserver();

    void renderInitialDiagram();

    return () => {
      cleanupWindow();
      cleanupScroll();
      cleanupResizeObserver();
    };
  });

  $: if (initialStepIndex !== previousInitialStepIndex) {
    previousInitialStepIndex = initialStepIndex;
    state = player.setStepIndex(initialStepIndex);
    closeNodeStepChooser();
    void syncFocusState();
  }

  $: nodeStepIndex = createDiagramElementStepIndex(tour);

  async function goToStepIndex(stepIndex: number): Promise<void> {
    closeNodeStepChooser();
    state = player.setStepIndex(stepIndex);
    await syncFocusState();
    await navigateToStep(state.step.index);
  }

  // Steps replace the history entry, so the browser Back button leaves the tour.
  async function navigateToStep(stepNumber: number): Promise<void> {
    const href = createTourHref(selectedSlug, stepNumber);

    if (isStaticRuntime()) {
      window.location.replace(href);
      return;
    }

    // eslint-disable-next-line svelte/no-navigation-without-resolve -- createTourHref resolves
    await goto(href, {
      invalidateAll: false,
      keepFocus: true,
      noScroll: true,
      replaceState: true
    });
  }

  function waitForDiagramLayout(): Promise<void> {
    return new Promise((resolveLayout) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolveLayout();
        });
      });
    });
  }

  function readDiagramContext(): {
    container: HTMLDivElement;
    content: HTMLDivElement;
  } | null {
    const container = readBoundElement(diagramContainer);
    const content = readBoundElement(diagramContent);

    return container !== null && content !== null ? { container, content } : null;
  }

  function readBoundElement<T extends HTMLElement>(value: T | undefined): T | null {
    return value ?? null;
  }

  function handleWindowPointerDown(event: PointerEvent): void {
    if (!shouldCloseNodeStepChooser(event)) {
      return;
    }

    closeNodeStepChooser();
  }

  async function toggleColumn(): Promise<void> {
    isColumnCollapsed = !isColumnCollapsed;
    safeStorage.setItem(COLUMN_STORAGE_KEY, String(isColumnCollapsed));
    await tick();
    await syncFocusState("auto");
  }

  async function renderInitialDiagram(): Promise<void> {
    try {
      await renderMermaidDiagram({
        container: diagramContent,
        diagram: tour.diagram
      });
      hasRenderedDiagram = true;
      syncRenderedSvgZoom();
      refreshNavigableNodeState();
      preferredZoomScale = createInitialZoomScale(readDiagramFitScale());
      await syncFocusState("auto");
      await waitForDiagramLayout();
      await syncFocusState("auto");
    } catch (_error) {
      diagramError = getMermaidErrorMessage();
      toast.error(diagramError);
    }
  }

  function hydrateViewportMode(): void {
    isCompactViewport = window.innerWidth < COMPACT_BREAKPOINT;
  }

  function hydrateColumnState(): void {
    isColumnCollapsed = safeStorage.getItem(COLUMN_STORAGE_KEY) === "true";
  }

  function attachWindowListeners(): () => void {
    const handleResize = (): void => {
      hydrateViewportMode();
      updateMinimapGeometry();
      void syncFocusState("auto");
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }

  function attachDiagramScrollListener(): () => void {
    const container = readBoundElement(diagramContainer);

    if (container === null) {
      return () => undefined;
    }

    const handleScroll = (): void => {
      updateMinimapGeometry();
    };

    container.addEventListener("scroll", handleScroll);

    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }

  function attachDiagramResizeObserver(): () => void {
    if (typeof ResizeObserver === "undefined") {
      return () => undefined;
    }

    const currentContext = readDiagramContext();

    if (currentContext === null) {
      return () => undefined;
    }

    const observer = new ResizeObserver(() => {
      updateMinimapGeometry();
    });

    observer.observe(currentContext.container);
    observer.observe(currentContext.content);

    return () => {
      observer.disconnect();
    };
  }

  function updateMinimapGeometry(): void {
    minimapGeometry = shouldHideMinimapGeometry() ? null : createCurrentMinimapGeometry();
  }

  async function updateZoomScale(nextZoomScale: number): Promise<void> {
    const zoomContext = readZoomContext();

    if (zoomContext === null) {
      return;
    }

    const previousMetrics = readDiagramMinimapMetrics(zoomContext.context);

    if (!applyZoomScaleToSvg(zoomContext.svg, nextZoomScale)) {
      return;
    }

    setPreferredZoomScale(nextZoomScale);
    await waitForDiagramLayout();
    preserveZoomViewport(zoomContext.context, previousMetrics);
  }

  function readZoomContext():
    | {
        context: { container: HTMLDivElement; content: HTMLDivElement };
        svg: SVGSVGElement;
      }
    | null {
    const context = readDiagramContext();

    if (context === null) {
      return null;
    }

    return createZoomContext(context);
  }

  function applyZoomScaleToSvg(svg: SVGSVGElement, nextZoomScale: number): boolean {
    return applySvgZoom(svg, nextZoomScale);
  }

  function createFitZoomScale(
    zoomContext: {
      context: { container: HTMLDivElement; content: HTMLDivElement };
      svg: SVGSVGElement;
    },
    elementSelector: string
  ): number | null {
    const contentBounds = readIntrinsicDiagramBounds(zoomContext, elementSelector);
    const svgSize = readZoomSvgSize(zoomContext.svg);

    return contentBounds === null || svgSize === null
      ? null
      : createContentZoomToFitScale({
          bounds: contentBounds,
          svgHeight: svgSize.height,
          svgWidth: svgSize.width,
          viewportHeight: zoomContext.context.container.clientHeight,
          viewportWidth: zoomContext.context.container.clientWidth
        });
  }

  function centerZoomViewportOnDiagram(
    context: { container: HTMLDivElement; content: HTMLDivElement },
    behavior: ScrollBehavior = "auto"
  ): void {
    const contentBounds = readRenderedDiagramBounds(context.content, DIAGRAM_FIT_ELEMENT_SELECTOR);

    if (contentBounds === null) {
      return;
    }

    writeDiagramScrollPosition(
      createCenteredContentScrollPosition({
        bounds: contentBounds,
        metrics: readCurrentMetrics(context)
      }),
      behavior
    );
  }

  function applyNextZoomScale(svg: SVGSVGElement, nextZoomScale: number): boolean {
    if (!applyZoomScaleToSvg(svg, nextZoomScale)) {
      return false;
    }

    zoomScale = nextZoomScale;

    return true;
  }

  function preserveZoomViewport(context: {
    container: HTMLDivElement;
    content: HTMLDivElement;
  }, previousMetrics: DiagramMinimapMetrics): void {
    const nextPosition = createPreservedZoomScrollPosition({
      nextMetrics: readCurrentMetrics(context),
      previousMetrics
    });

    writeDiagramScrollPosition(nextPosition, "auto");
  }

  function readCurrentMetrics(context: {
    container: HTMLDivElement;
    content: HTMLDivElement;
  }): DiagramMinimapMetrics {
    return readDiagramMinimapMetrics(context);
  }

  function readIntrinsicDiagramBounds(
    zoomContext: {
      context: { container: HTMLDivElement; content: HTMLDivElement };
      svg: SVGSVGElement;
    },
    elementSelector: string
  ): DiagramZoomContentBounds | null {
    const renderedBounds = readRenderedDiagramBounds(zoomContext.context.content, elementSelector);
    const svgOrigin = readRenderedSvgOrigin(zoomContext.context.content, zoomContext.svg);
    const currentZoomScale = readZoomScaleFromSvg(zoomContext.svg);

    if (hasMissingIntrinsicBoundsInput(renderedBounds, svgOrigin, currentZoomScale)) {
      return null;
    }

    return createIntrinsicDiagramBounds({ currentZoomScale, renderedBounds, svgOrigin } as {
      currentZoomScale: number;
      renderedBounds: DiagramZoomContentBounds;
      svgOrigin: { left: number; top: number };
    });
  }

  function readRenderedDiagramBounds(
    content: HTMLDivElement,
    elementSelector: string
  ): DiagramZoomContentBounds | null {
    return mergeDiagramBounds(
      Array.from(content.querySelectorAll<Element>(elementSelector))
        .map((element) => toRenderedDiagramBounds(content, element))
        .filter((bounds): bounds is DiagramZoomContentBounds => bounds !== null)
    );
  }

  function toRenderedDiagramBounds(
    content: HTMLDivElement,
    element: Element
  ): DiagramZoomContentBounds | null {
    const contentRect = content.getBoundingClientRect();
    const elementRect = element.getBoundingClientRect();

    return hasUsableDiagramRect(elementRect)
      ? {
          left: elementRect.left - contentRect.left,
          top: elementRect.top - contentRect.top,
          width: elementRect.width,
          height: elementRect.height
        }
      : null;
  }

  function mergeDiagramBounds(boundsList: DiagramZoomContentBounds[]): DiagramZoomContentBounds | null {
    if (boundsList.length === 0) {
      return null;
    }

    return boundsList.reduce((currentBounds, bounds) => {
      const right = Math.max(currentBounds.left + currentBounds.width, bounds.left + bounds.width);
      const bottom = Math.max(currentBounds.top + currentBounds.height, bounds.top + bounds.height);
      const left = Math.min(currentBounds.left, bounds.left);
      const top = Math.min(currentBounds.top, bounds.top);

      return {
        left,
        top,
        width: right - left,
        height: bottom - top
      };
    });
  }

  function readRenderedSvgOrigin(
    content: HTMLDivElement,
    svg: SVGSVGElement
  ): { left: number; top: number } | null {
    const contentRect = content.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();

    return hasUsableDiagramRect(svgRect)
      ? {
          left: svgRect.left - contentRect.left,
          top: svgRect.top - contentRect.top
        }
      : null;
  }

  function readZoomScaleFromSvg(svg: SVGSVGElement): number | null {
    return readPositiveFiniteNumber(svg.dataset.zoomScale ?? String(zoomScale));
  }

  function readZoomSvgSize(svg: SVGSVGElement): { height: number; width: number } | null {
    const currentZoomScale = readZoomScaleFromSvg(svg);
    const width = readZoomSvgDimension(svg.dataset.intrinsicWidth, svg.getAttribute("width"), currentZoomScale);
    const height = readZoomSvgDimension(
      svg.dataset.intrinsicHeight,
      svg.getAttribute("height"),
      currentZoomScale
    );

    return width === null || height === null ? null : { height, width };
  }

  function readZoomSvgDimension(
    intrinsicValue: string | undefined,
    renderedValue: string | null,
    currentZoomScale: number | null
  ): number | null {
    return (
      readPositiveFiniteNumber(intrinsicValue ?? null) ??
      readRenderedZoomSvgDimension(renderedValue, currentZoomScale)
    );
  }

  function hasUsableDiagramRect(rect: DOMRect): boolean {
    return rect.width + rect.height > 0;
  }

  function hasMissingIntrinsicBoundsInput(
    renderedBounds: DiagramZoomContentBounds | null,
    svgOrigin: { left: number; top: number } | null,
    currentZoomScale: number | null
  ): boolean {
    return renderedBounds === null || svgOrigin === null || currentZoomScale === null;
  }

  function createIntrinsicDiagramBounds(input: {
    currentZoomScale: number;
    renderedBounds: DiagramZoomContentBounds;
    svgOrigin: { left: number; top: number };
  }): DiagramZoomContentBounds {
    return {
      left: (input.renderedBounds.left - input.svgOrigin.left) / input.currentZoomScale,
      top: (input.renderedBounds.top - input.svgOrigin.top) / input.currentZoomScale,
      width: input.renderedBounds.width / input.currentZoomScale,
      height: input.renderedBounds.height / input.currentZoomScale
    };
  }

  function readRenderedZoomSvgDimension(
    renderedValue: string | null,
    currentZoomScale: number | null
  ): number | null {
    const renderedDimension = readPositiveFiniteNumber(renderedValue);

    return renderedDimension === null || currentZoomScale === null
      ? null
      : renderedDimension / currentZoomScale;
  }

  function readPositiveFiniteNumber(value: string | null): number | null {
    const parsed = Number(value);

    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  async function handleDiagramClick(event: MouseEvent): Promise<void> {
    const nodeElement = readClickedNodeElement(event);
    const nodeClickInput = readNodeClickInput(nodeElement);

    if (nodeClickInput === null) {
      closeNodeStepChooser();

      return;
    }

    if (shouldNavigateDirectly(nodeClickInput.matchingSteps)) {
      await goToSingleNodeStep(nodeClickInput.matchingSteps);

      return;
    }

    nodeStepChooser = createNodeStepChooser(nodeClickInput);
    refreshNavigableNodeState();
  }

  function readCurrentMinimapMetrics(): DiagramMinimapMetrics | null {
    const currentContext = readDiagramContext();

    return currentContext === null
      ? null
      : readDiagramMinimapMetrics({
          container: currentContext.container,
          content: currentContext.content
        });
  }

  function writeDiagramScrollPosition(position: {
    scrollLeft: number;
    scrollTop: number;
  } | null, behavior: ScrollBehavior = "auto"): void {
    const scrollTarget = readScrollTarget(position);

    if (scrollTarget === null) {
      return;
    }

    applyDiagramScrollPosition(scrollTarget.container, scrollTarget.position, behavior);
    updateMinimapGeometry();
  }

  function readScrollTarget(
    position: { scrollLeft: number; scrollTop: number } | null
  ): { container: HTMLDivElement; position: { scrollLeft: number; scrollTop: number } } | null {
    const container = readBoundElement(diagramContainer);

    return container === null || position === null ? null : { container, position };
  }

  function shouldHideMinimapGeometry(): boolean {
    return isCompactViewport || !hasRenderedDiagram || readDiagramContext() === null;
  }

  function createCurrentMinimapGeometry(): DiagramMinimapGeometry | null {
    const currentContext = readDiagramContext();

    return currentContext === null
      ? null
      : createDiagramMinimapGeometry({
          connectors: readDiagramMinimapConnectors({
            content: currentContext.content
          }),
          nodeRects: readDiagramMinimapNodeRects({
            content: currentContext.content,
            excludedSelector: MINIMAP_CONTAINER_SELECTOR,
            focusedElementIds: tour.diagram.elements.map((element) => element.id)
          }),
          focusedNodeRects: readDiagramMinimapNodeRects({
            content: currentContext.content,
            excludedSelector: MINIMAP_CONNECTOR_SELECTOR,
            focusedElementIds: state.focusedElementIds
          }),
          metrics: readDiagramMinimapMetrics({
            container: currentContext.container,
            content: currentContext.content
          }),
          minimapSize: MINIMAP_SIZE
        });
  }

  function refreshNavigableNodeState(): void {
    const content = readBoundElement(diagramContent);

    if (content === null) {
      return;
    }

    content
      .querySelectorAll<DiagramNodeElement>(INTERACTIVE_DIAGRAM_ELEMENT_SELECTOR)
      .forEach((element) => {
        applyNodeStepTargetState(element);
      });
  }

  function applyNodeStepTargetState(element: DiagramNodeElement): void {
    const nodeId = readNodeStepTargetId(element);

    if (!hasNodeStepMatches(nodeStepIndex, nodeId)) {
      clearNodeStepTargetState(element);

      return;
    }

    element.dataset.stepTarget = "true";
    setNodeStepTargetActiveState(element, nodeId);
  }

  function clearNodeStepTargetState(element: DiagramNodeElement): void {
    element.removeAttribute("data-step-target");
    element.removeAttribute("data-step-target-active");
  }

  function setNodeStepTargetActiveState(element: DiagramNodeElement, nodeId: string): void {
    if (nodeStepChooser?.nodeId === nodeId) {
      element.dataset.stepTargetActive = "true";

      return;
    }

    element.removeAttribute("data-step-target-active");
  }

  function readClickedNodeElement(event: MouseEvent): DiagramNodeElement | null {
    const target = event.target;

    return target instanceof Element
      ? target.closest<DiagramNodeElement>(INTERACTIVE_DIAGRAM_ELEMENT_SELECTOR)
      : null;
  }

  function createNodeStepChooser(
    input: {
      matchingSteps: number[];
      nodeElement: DiagramNodeElement;
    }
  ): NodeStepChooser | null {
    const shell = readBoundElement(diagramShell);

    if (shell === null) {
      return null;
    }

    return {
      label: readChooserNodeLabel(input.nodeElement),
      ...readNodeChooserPosition(shell, input.nodeElement),
      nodeId: readNodeStepTargetId(input.nodeElement),
      options: createNodeStepChoices(tour, input.matchingSteps)
    };
  }

  function readChooserNodeLabel(nodeElement: DiagramNodeElement): string {
    return readFirstDefinedNodeStepTargetValue([
      nodeElement.dataset.diagramElementLabel,
      nodeElement.dataset.nodeLabel,
      nodeElement.dataset.diagramElementId,
      nodeElement.dataset.nodeId,
      "Element"
    ]);
  }

  function readNodeStepTargetId(nodeElement: DiagramNodeElement): string {
    return readFirstDefinedNodeStepTargetValue([
      nodeElement.dataset.diagramElementId,
      nodeElement.dataset.nodeId,
      ""
    ]);
  }

  function readFirstDefinedNodeStepTargetValue(values: Array<string | undefined>): string {
    return values.find((value) => value !== undefined) ?? "";
  }

  function readNodeChooserPosition(
    shell: HTMLDivElement,
    nodeElement: DiagramNodeElement
  ): { left: number; top: number } {
    const shellRect = shell.getBoundingClientRect();
    const nodeRect = nodeElement.getBoundingClientRect();

    return {
      left: clampNodeChooserLeft(nodeRect.left - shellRect.left),
      top: nodeRect.bottom - shellRect.top + 10
    };
  }

  function clampNodeChooserLeft(value: number): number {
    const shell = readBoundElement(diagramShell);

    if (shell === null) {
      return value;
    }

    return Math.max(12, Math.min(value, shell.clientWidth - NODE_CHOOSER_WIDTH - 12));
  }

  function closeNodeStepChooser(): void {
    nodeStepChooser = null;
    refreshNavigableNodeState();
  }

  function syncRenderedSvgZoom(): void {
    const svg = readRenderedZoomSvg(readDiagramContext());

    if (svg === null) {
      return;
    }

    applySvgZoom(svg, zoomScale);
  }

  function shouldCloseNodeStepChooser(event: PointerEvent): boolean {
    if (nodeStepChooser === null) {
      return false;
    }

    const target = event.target;

    if (!(target instanceof Element)) {
      return true;
    }

    return (
      target.closest(`[data-testid='node-step-chooser'], ${INTERACTIVE_DIAGRAM_ELEMENT_SELECTOR}`) ===
      null
    );
  }

  function readNodeClickInput(
    nodeElement: DiagramNodeElement | null
  ): { matchingSteps: number[]; nodeElement: DiagramNodeElement } | null {
    if (nodeElement === null) {
      return null;
    }

    return createNodeClickInputPayload(nodeElement, readNodeStepMatchesForElement(nodeElement));
  }

  function shouldNavigateDirectly(matchingSteps: number[]): boolean {
    return matchingSteps.length === 1;
  }

  async function goToSingleNodeStep(matchingSteps: number[]): Promise<void> {
    await goToStepIndex(matchingSteps[0]);
  }

  function readNodeStepMatchesForElement(nodeElement: DiagramNodeElement): number[] {
    return readDiagramElementStepMatches(
      nodeStepIndex,
      nodeElement.dataset.diagramElementId ?? nodeElement.dataset.nodeId ?? ""
    );
  }

  function createNodeClickInputPayload(
    nodeElement: DiagramNodeElement,
    matchingSteps: number[]
  ): { matchingSteps: number[]; nodeElement: DiagramNodeElement } | null {
    return matchingSteps.length === 0 ? null : { matchingSteps, nodeElement };
  }

  function applyDiagramScrollPosition(
    container: HTMLDivElement,
    position: {
      scrollLeft: number;
      scrollTop: number;
    },
    behavior: ScrollBehavior
  ): void {
    if (typeof container.scrollTo === "function") {
      scrollDiagramContainer(container, position, behavior);

      return;
    }

    container.scrollLeft = position.scrollLeft;
    container.scrollTop = position.scrollTop;
  }

  function scrollDiagramContainer(
    container: HTMLDivElement,
    position: {
      scrollLeft: number;
      scrollTop: number;
    },
    behavior: ScrollBehavior
  ): void {
    container.scrollTo({
      behavior,
      left: position.scrollLeft,
      top: position.scrollTop
    });
  }

  function readRenderedSvg(content: HTMLDivElement | null | undefined): SVGSVGElement | null {
    return content?.querySelector("svg") ?? null;
  }

  function shouldIgnoreKeyboardNavigation(event: KeyboardEvent): boolean {
    if (hasKeyboardNavigationBlocker(event)) {
      return true;
    }

    return readActiveInteractionContextFromDocument(document) !== "diagram";
  }

  function hasKeyboardNavigationBlocker(event: KeyboardEvent): boolean {
    return [
      event.defaultPrevented,
      hasNavigationModifierKeys(event),
      isTypingTarget(event.target)
    ].some(Boolean);
  }

  function hasNavigationModifierKeys(event: KeyboardEvent): boolean {
    return [event.altKey, event.ctrlKey, event.metaKey, event.shiftKey].some(Boolean);
  }

  function isTypingTarget(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && (
      target.isContentEditable ||
      target.closest("input, textarea, select, [contenteditable='true']") !== null
    );
  }

  function readRenderedZoomSvg(
    context: { container: HTMLDivElement; content: HTMLDivElement } | null
  ): SVGSVGElement | null {
    return context === null ? null : readRenderedSvg(context.content);
  }

  function createZoomContext(context: {
    container: HTMLDivElement;
    content: HTMLDivElement;
  }): {
    context: { container: HTMLDivElement; content: HTMLDivElement };
    svg: SVGSVGElement;
  } | null {
    const svg = readRenderedZoomSvg(context);

    return svg === null ? null : { context, svg };
  }
</script>

<svelte:window on:keydown={handleWindowKeyDown} on:pointerdown={handleWindowPointerDown} />

<section class="player-canvas" data-testid="player-canvas">
  <TourColumn
    isCollapsed={isColumnCollapsed}
    onStep={(stepIndex) => void goToStepIndex(stepIndex)}
    onToggle={() => void toggleColumn()}
    {state}
    {tour}
  >
    {#if !isCompactViewport}
      <div class="camera-control-panel" data-testid="camera-control-panel">
        {#if !isColumnCollapsed}
          <TourMinimap
            geometry={minimapGeometry}
            size={MINIMAP_SIZE}
            readMetrics={readCurrentMinimapMetrics}
            onScroll={writeDiagramScrollPosition}
          />
        {/if}

        <div class="viewport-toolbar" data-testid="viewport-toolbar" role="group" aria-label="Zoom">
          <div class="viewport-toolbar__actions" data-testid="zoom-primary-controls">
            <button
              type="button"
              class="viewport-toolbar__button"
              data-testid="zoom-out-button"
              aria-label="Zoom out"
              title="Zoom out"
              disabled={!canZoomOut(zoomScale)}
              on:click={() => void zoomOut()}
            >
              <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.500 1.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10M10.200 10.200l4.300 4.300M4.250 6.500h4.500"></path></svg>
            </button>
            <p class="viewport-toolbar__value" data-testid="zoom-value">{formatZoomPercentage(zoomScale)}</p>
            <button
              type="button"
              class="viewport-toolbar__button"
              data-testid="zoom-in-button"
              aria-label="Zoom in"
              title="Zoom in"
              disabled={!canZoomIn(zoomScale)}
              on:click={() => void zoomIn()}
            >
              <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.500 1.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10M10.200 10.200l4.300 4.300M4.250 6.500h4.500M6.500 4.250v4.500"></path></svg>
            </button>
            <button
              type="button"
              class="viewport-toolbar__button"
              data-testid="zoom-fit-button"
              aria-label="Fit diagram to view"
              title="Fit diagram to view"
              on:click={() => void fitZoomToView()}
            >
              <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"></path></svg>
              Fit
            </button>
          </div>
          <button
            type="button"
            class="viewport-toolbar__button"
            data-testid="zoom-one-hundred-button"
            aria-label="Reset zoom to 100%"
            title="Reset zoom to 100%"
            disabled={zoomScale === DEFAULT_ZOOM_SCALE}
            on:click={() => void resetZoom()}
          >
            100%
          </button>
        </div>
      </div>
    {/if}
  </TourColumn>

  <div
    bind:this={diagramShell}
    class="diagram-shell"
    data-testid="diagram-shell"
  >
    <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
    <div
      bind:this={diagramContainer}
      data-testid="diagram-container"
      class="diagram"
      on:click={handleDiagramClick}
    >
      <div
        bind:this={diagramContent}
        data-testid="diagram-stage-inner"
        class="diagram-stage-inner"
      ></div>
    </div>

    {#if nodeStepChooser !== null}
      <div
        class="node-step-chooser"
        data-testid="node-step-chooser"
        style={`left:${nodeStepChooser.left}px;top:${nodeStepChooser.top}px;`}
      >
        <p class="node-step-chooser__title">{nodeStepChooser.label}</p>
        <div class="node-step-chooser__list">
          {#each nodeStepChooser.options as option (option.stepIndex)}
            <button
              type="button"
              class="node-step-chooser__option"
              data-testid="node-step-choice"
              on:click={() => void goToStepIndex(option.stepIndex)}
            >
              <span class="node-step-chooser__step">Step {option.stepNumber}</span>
              <span class="node-step-chooser__preview">{option.preview}</span>
            </button>
          {/each}
        </div>
      </div>
    {/if}

    {#if diagramError.length > 0}
      <p data-testid="diagram-error" class="diagram-error" role="alert">{diagramError}</p>
    {/if}
  </div>
</section>
