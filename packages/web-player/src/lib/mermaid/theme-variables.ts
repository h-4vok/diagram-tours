import type { ResolvedDiagram } from "@diagram-tour/core";


const MERMAID_FONT_STACK = "Geist, Inter, Segoe UI, system-ui, sans-serif";
type MermaidThemeVariables = Record<string, string | Record<string, string>>;

const MERMAID_THEME_DEFAULTS = {
  background: "#0e1116",
  fontFamily: MERMAID_FONT_STACK,
  lineColor: "#30363d",
  mainBkg: "#1c2128",
  nodeBorder: "#30363d",
  primaryBorderColor: "#30363d",
  primaryColor: "#1c2128",
  primaryTextColor: "#e6edf3",
  secondaryBorderColor: "#30363d",
  secondaryColor: "#161b22",
  secondaryTextColor: "#e6edf3",
  tertiaryBorderColor: "#30363d",
  tertiaryColor: "#161b22",
  tertiaryTextColor: "#e6edf3",
  textColor: "#e6edf3"
} satisfies MermaidThemeVariables;

const SEQUENCE_THEME_VARIABLES = {
  actorBkg: "var(--color-node-base-fill, #1c2128)",
  actorBorder: "var(--color-node-base-stroke, #30363d)",
  actorLineColor: "var(--color-node-base-stroke, #30363d)",
  actorTextColor: "var(--color-node-base-text, #e6edf3)",
  activationBkgColor: "var(--bg-surface, #161b22)",
  activationBorderColor: "var(--border-subtle, #30363d)",
  altSectionBkgColor: "var(--bg-surface, #161b22)",
  labelBoxBkgColor: "var(--bg-surface, #161b22)",
  labelBoxBorderColor: "var(--border-subtle, #30363d)",
  labelTextColor: "var(--text-primary, #e6edf3)",
  loopLineColor: "var(--border-subtle, #30363d)",
  loopTextColor: "var(--text-primary, #e6edf3)",
  noteBkgColor: "var(--bg-surface, #161b22)",
  noteBorderColor: "var(--border-subtle, #30363d)",
  noteTextColor: "var(--text-primary, #e6edf3)",
  sectionBkgColor: "var(--bg-surface, #161b22)",
  sectionBkgColor2: "var(--bg-base, #0e1116)",
  sequenceNumberColor: "var(--text-secondary, #8b949e)",
  signalColor: "var(--color-node-base-stroke, #30363d)",
  signalTextColor: "var(--color-node-base-text, #e6edf3)"
} satisfies MermaidThemeVariables;

const STATE_DIAGRAM_THEME_VARIABLES = {
  compositeBackground: "var(--bg-surface, #161b22)",
  compositeTitleBackground: "var(--color-node-base-fill, #1c2128)",
  labelBackgroundColor: "var(--bg-surface, #161b22)",
  stateBkg: "var(--color-node-base-fill, #1c2128)",
  stateBorder: "var(--color-node-base-stroke, #30363d)",
  stateLabelColor: "var(--color-node-base-text, #e6edf3)",
  transitionColor: "var(--color-node-base-stroke, #30363d)"
} satisfies MermaidThemeVariables;

const ARCHITECTURE_THEME_VARIABLES = {
  archEdgeArrowColor: "var(--color-node-base-stroke, #30363d)",
  archEdgeColor: "var(--color-node-base-stroke, #30363d)",
  archGroupBorderColor: "var(--color-node-base-stroke, #30363d)",
  archGroupBorderWidth: "1.4px"
} satisfies MermaidThemeVariables;

const CHART_PALETTE = Array.from({ length: 8 }, (_, index) => `var(--chart-${index + 1})`);

const XY_CHART_THEME_VARIABLES: MermaidThemeVariables = {
  xyChart: { backgroundColor: "transparent", plotColorPalette: CHART_PALETTE.join(",") }
};

// shortcut: pies past eight slices repeat the palette, extend --chart-* when a tour needs more.
const PIE_THEME_VARIABLES: MermaidThemeVariables = {
  ...Object.fromEntries(
    [...CHART_PALETTE, ...CHART_PALETTE.slice(0, 4)].map((color, index) => [`pie${index + 1}`, color])
  ),
  pieLegendTextColor: "var(--color-node-base-text)",
  pieOpacity: "1",
  pieOuterStrokeWidth: "0px",
  pieSectionTextColor: "#fff",
  pieStrokeColor: "var(--color-node-base-fill)",
  pieTitleTextColor: "var(--color-node-base-text)"
};

const GANTT_THEME_VARIABLES = {
  activeTaskBkgColor: "var(--chart-6)",
  activeTaskBorderColor: "var(--chart-6)",
  altSectionBkgColor: "var(--bg-surface)",
  critBkgColor: "var(--chart-2)",
  critBorderColor: "var(--chart-2)",
  doneTaskBkgColor: "var(--chart-8)",
  doneTaskBorderColor: "var(--chart-8)",
  excludeBkgColor: "var(--gantt-exclude-fill)",
  gridColor: "var(--color-node-base-stroke)",
  sectionBkgColor: "transparent",
  sectionBkgColor2: "transparent",
  taskBkgColor: "var(--chart-1)",
  taskBorderColor: "var(--chart-1)",
  // Mermaid picks one of these per status; the stylesheet decides by label position instead.
  taskTextClickableColor: "var(--gantt-label-fill)",
  taskTextColor: "var(--gantt-label-fill)",
  taskTextDarkColor: "var(--gantt-label-fill)",
  taskTextOutsideColor: "var(--gantt-label-fill)",
  titleColor: "var(--text-primary)",
  todayLineColor: "var(--text-primary)",
  vertLineColor: "var(--text-primary)"
} satisfies MermaidThemeVariables;

/* Mermaid's 10px default is too small to read; it must be set here because labels are measured on render. */
const GIT_GRAPH_THEME_VARIABLES = {
  commitLabelFontSize: "14px",
  tagLabelFontSize: "13px"
} satisfies MermaidThemeVariables;

const DIAGRAM_THEME_VARIABLES: Partial<Record<ResolvedDiagram["type"], MermaidThemeVariables>> = {
  architecture: ARCHITECTURE_THEME_VARIABLES,
  gantt: GANTT_THEME_VARIABLES,
  gitGraph: GIT_GRAPH_THEME_VARIABLES,
  pie: PIE_THEME_VARIABLES,
  quadrantChart: { quadrantPointFill: "var(--chart-1)" },
  sequence: SEQUENCE_THEME_VARIABLES,
  stateDiagram: STATE_DIAGRAM_THEME_VARIABLES,
  xychart: XY_CHART_THEME_VARIABLES
};

const ZENUML_THEME_RULES = [
  [".frame-border-outer, .frame-header-line, .participant-box, .lifeline, .occurrence, .fragment-border, .group-outline", "stroke", "var(--color-node-base-stroke)"],
  [".frame-border-inner, .frame-header-bg, .participant-box, .occurrence, .fragment-header, .group-title-bg", "fill", "var(--color-node-base-fill)"],
  [".frame-title, .participant-label, .message-label, .fragment-label, .fragment-condition, .fragment-section-label, .return-label, .group-title-text", "fill", "var(--color-node-base-text)"],
  [".participant-icon, .return-icon", "fill", "var(--color-node-base-text)"],
  [".message-line, .arrow-head, .return-line, .return-arrow", "stroke", "var(--color-node-base-stroke)"],
  [".fragment-separator, .divider-bg", "stroke", "var(--border-subtle)"],
  [".fragment-separator, .seq-number, .comment-text, .divider-label", "fill", "var(--text-secondary)"]
] as const;

export function readMermaidThemeVariables(container: HTMLElement, diagram: ResolvedDiagram): MermaidThemeVariables {
  const themeStyles = getComputedStyle(readThemeTarget(container));
  const themeVariables = {
    ...readPrimaryThemeVariables(themeStyles),
    ...readSecondaryThemeVariables(themeStyles),
    background: readThemeToken(themeStyles, "--bg-base", MERMAID_THEME_DEFAULTS.background),
    fontFamily: MERMAID_FONT_STACK
  };

  return { ...themeVariables, ...DIAGRAM_THEME_VARIABLES[diagram.type] };
}

function readPrimaryThemeVariables(styles: CSSStyleDeclaration): MermaidThemeVariables {
  return {
    lineColor: readThemeToken(styles, "--color-node-base-stroke", MERMAID_THEME_DEFAULTS.lineColor),
    mainBkg: readThemeToken(styles, "--color-node-base-fill", MERMAID_THEME_DEFAULTS.mainBkg),
    nodeBorder: readThemeToken(styles, "--color-node-base-stroke", MERMAID_THEME_DEFAULTS.nodeBorder),
    primaryBorderColor: readThemeToken(
      styles,
      "--color-node-base-stroke",
      MERMAID_THEME_DEFAULTS.primaryBorderColor
    ),
    primaryColor: readThemeToken(styles, "--color-node-base-fill", MERMAID_THEME_DEFAULTS.primaryColor),
    primaryTextColor: readThemeToken(
      styles,
      "--color-node-base-text",
      MERMAID_THEME_DEFAULTS.primaryTextColor
    )
  };
}

function readSecondaryThemeVariables(styles: CSSStyleDeclaration): MermaidThemeVariables {
  return {
    secondaryBorderColor: readThemeToken(
      styles,
      "--border-subtle",
      MERMAID_THEME_DEFAULTS.secondaryBorderColor
    ),
    secondaryColor: readThemeToken(styles, "--bg-surface", MERMAID_THEME_DEFAULTS.secondaryColor),
    secondaryTextColor: readThemeToken(styles, "--text-primary", MERMAID_THEME_DEFAULTS.secondaryTextColor),
    tertiaryBorderColor: readThemeToken(
      styles,
      "--border-subtle",
      MERMAID_THEME_DEFAULTS.tertiaryBorderColor
    ),
    tertiaryColor: readThemeToken(styles, "--bg-surface", MERMAID_THEME_DEFAULTS.tertiaryColor),
    tertiaryTextColor: readThemeToken(styles, "--text-primary", MERMAID_THEME_DEFAULTS.tertiaryTextColor),
    textColor: readThemeToken(styles, "--text-primary", MERMAID_THEME_DEFAULTS.textColor)
  };
}

function readThemeTarget(container: HTMLElement): Element {
  return container.closest(".theme-root") ?? document.querySelector(".theme-root") ?? document.documentElement;
}

function readThemeToken(
  styles: CSSStyleDeclaration,
  token: string,
  fallback: string
): string {
  const value = styles.getPropertyValue(token).trim();

  return value.length > 0 ? value : fallback;
}

export function applyZenUmlTheme(container: HTMLElement): void {
  const svg = container.querySelector<SVGSVGElement>('svg[aria-roledescription="zenuml"]');

  if (svg === null) {
    return;
  }
  ZENUML_THEME_RULES.forEach(([selector, property, value]) => {
    svg.querySelectorAll<SVGElement>(selector).forEach((element) => element.style.setProperty(property, value));
  });
}
