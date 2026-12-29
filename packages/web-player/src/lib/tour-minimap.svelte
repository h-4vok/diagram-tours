<svelte:options runes={false} />

<script lang="ts">
  import { onDestroy } from "svelte";

  import {
    createMinimapCenterScrollPosition,
    createMinimapViewportScrollPosition,
    type DiagramMinimapGeometry,
    type DiagramMinimapMetrics,
    type DiagramMinimapRect,
    type DiagramMinimapSize
  } from "$lib/diagram-minimap";

  type ScrollPosition = { scrollLeft: number; scrollTop: number };
  type ViewportDragState = { offsetX: number; offsetY: number; pointerId: number };
  type MinimapPoint = { x: number; y: number };

  export let geometry: DiagramMinimapGeometry | null;
  export let size: DiagramMinimapSize;
  /* Apart from the geometry, so that scrolling does not redraw every marker. */
  export let viewportRect: DiagramMinimapRect | null;
  export let readMetrics: () => DiagramMinimapMetrics | null;
  export let onScroll: (position: ScrollPosition | null) => void;

  let surface: HTMLDivElement | undefined;
  let optimisticViewportRect: DiagramMinimapRect | null = null;
  let viewportDragState: ViewportDragState | null = null;
  $: renderedViewportRect = optimisticViewportRect ?? viewportRect;

  onDestroy(() => {
    if (typeof window !== "undefined") {
      detachViewportDrag();
    }
  });

  function handleSurfacePointerDown(event: PointerEvent): void {
    const metrics = readMetrics();
    const minimapPoint = readMinimapPoint(event);

    if (metrics === null || minimapPoint === null) {
      return;
    }

    onScroll(createMinimapCenterScrollPosition({ metrics, minimapPoint, minimapSize: size }));
  }

  function handleViewportPointerDown(event: PointerEvent): void {
    const viewportRect = event.currentTarget as HTMLElement;
    const bounds = viewportRect.getBoundingClientRect();

    viewportDragState = {
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top,
      pointerId: event.pointerId
    };
    window.addEventListener("pointermove", handleViewportPointerMove);
    window.addEventListener("pointerup", handleViewportPointerUp);
    event.preventDefault();
    event.stopPropagation();
  }

  function handleViewportPointerMove(event: PointerEvent): void {
    const metrics = readMetrics();
    const viewportOrigin = readDraggedViewportOrigin(event);

    if (metrics === null || viewportOrigin === null) {
      return;
    }

    optimisticViewportRect = createOptimisticViewportRect(viewportOrigin);
    onScroll(createMinimapViewportScrollPosition({ metrics, minimapSize: size, viewportOrigin }));
  }

  function handleViewportPointerUp(event: PointerEvent): void {
    if (viewportDragState?.pointerId === event.pointerId) {
      detachViewportDrag();
    }
  }

  function detachViewportDrag(): void {
    optimisticViewportRect = null;
    viewportDragState = null;
    window.removeEventListener("pointermove", handleViewportPointerMove);
    window.removeEventListener("pointerup", handleViewportPointerUp);
  }

  function readPointerDragState(pointerId: number): ViewportDragState | null {
    return viewportDragState?.pointerId === pointerId ? viewportDragState : null;
  }

  function readDraggedViewportOrigin(event: PointerEvent): MinimapPoint | null {
    const dragState = readPointerDragState(event.pointerId);
    const minimapPoint = readMinimapPoint(event);

    return minimapPoint === null || dragState === null
      ? null
      : { x: minimapPoint.x - dragState.offsetX, y: minimapPoint.y - dragState.offsetY };
  }

  function createOptimisticViewportRect(origin: MinimapPoint): DiagramMinimapRect | null {
    if (geometry === null || viewportRect === null) {
      return null;
    }

    const { bounds } = geometry;

    return {
      ...viewportRect,
      left: clamp(origin.x, bounds.width - viewportRect.width),
      top: clamp(origin.y, bounds.height - viewportRect.height)
    };
  }

  function readMinimapPoint(event: PointerEvent): MinimapPoint | null {
    if (surface === undefined) {
      return null;
    }

    const rect = surface.getBoundingClientRect();

    return {
      x: clamp(event.clientX - rect.left, rect.width),
      y: clamp(event.clientY - rect.top, rect.height)
    };
  }

  function clamp(value: number, maxValue: number): number {
    return Math.max(0, Math.min(value, maxValue));
  }

  function formatRectStyle(rect: DiagramMinimapRect): string {
    return `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`;
  }

  function formatSegmentStyle(segment: { x1: number; x2: number; y1: number; y2: number }): string {
    const deltaX = segment.x2 - segment.x1;
    const deltaY = segment.y2 - segment.y1;
    const angle = (Math.atan2(deltaY, deltaX) * 180) / Math.PI;

    return `left:${segment.x1}px;top:${segment.y1}px;width:${Math.hypot(deltaX, deltaY)}px;transform:rotate(${angle}deg);`;
  }
</script>

<div class="minimap-shell" data-testid="minimap-shell">
  <p class="minimap-shell__label">Map</p>
  {#if geometry !== null}
    <div
      bind:this={surface}
      class="minimap-surface"
      role="group"
      aria-label="Navigation minimap"
      title="Click or drag to move around the diagram"
      data-testid="minimap-surface"
      style={`width:${geometry.bounds.width}px;height:${geometry.bounds.height}px;`}
      on:pointerdown={handleSurfacePointerDown}
    >
      {#each geometry.connectors as connector, connectorIndex (connectorIndex)}
        {#each connector.segments as segment, segmentIndex (segmentIndex)}
          <div
            class="minimap-edge-marker"
            class:minimap-edge-marker--focused={connector.isFocused}
            data-testid="minimap-edge-marker"
            style={formatSegmentStyle(segment)}
          ></div>
        {/each}
      {/each}

      {#each geometry.nodeRects as rect, index (index)}
        <div class="minimap-node-marker" data-testid="minimap-node-marker" style={formatRectStyle(rect)}></div>
      {/each}

      {#each geometry.focusRects as rect, index (index)}
        <div class="minimap-focus-marker" data-testid="minimap-focus-marker" style={formatRectStyle(rect)}></div>
      {/each}

      {#if renderedViewportRect !== null}
        <button
          type="button"
          class="minimap-viewport-rect"
          data-testid="minimap-viewport-rect"
          aria-label="Drag viewport"
          style={formatRectStyle(renderedViewportRect)}
          on:pointerdown={handleViewportPointerDown}
        ></button>
      {/if}
    </div>
  {/if}
</div>
