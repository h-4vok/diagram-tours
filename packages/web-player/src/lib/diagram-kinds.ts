import type { DiagramType } from "@diagram-tour/core";

export const DIAGRAM_FAMILIES = [
  "Processes and flows",
  "Systems and data models",
  "Plans and ideas",
  "Charts and numbers"
] as const;

export interface DiagramKind {
  family: (typeof DIAGRAM_FAMILIES)[number];
  /** Path data for a 16 by 16 pictogram. */
  icon: string;
  label: string;
}

const SEQUENCE_KIND: DiagramKind = {
  family: "Processes and flows",
  icon: "M3.500 1.500v13M12.500 1.500v13M3.500 5h8M9 2.500 11.500 5 9 7.500M12.500 11h-8M7 8.500 4.500 11 7 13.500",
  label: "Sequence diagram"
};

export const DIAGRAM_KINDS: Record<DiagramType, DiagramKind> = {
  architecture: {
    family: "Systems and data models",
    icon: "M2 2.500h12V7H2zM2 9h12v4.500H2zM4.500 4.750H6M4.500 11.250H6",
    label: "Architecture diagram"
  },
  block: {
    family: "Systems and data models",
    icon: "M1.500 2.500h6v5h-6zM10 2.500h4.500v5H10zM1.500 10h13v3.500h-13z",
    label: "Block diagram"
  },
  c4: {
    family: "Systems and data models",
    icon: "M8 1.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4M3 8.500h10v6H3z",
    label: "System context diagram"
  },
  classDiagram: {
    family: "Systems and data models",
    icon: "M2.500 2h11v12h-11zM2.500 5.750h11M5 8.500h6M5 11.250h4",
    label: "Class diagram"
  },
  erDiagram: {
    family: "Systems and data models",
    icon: "M3 4c0-3 10-3 10 0S3 7 3 4v8c0 3 10 3 10 0V4M3 8c0 3 10 3 10 0",
    label: "Data model"
  },
  flowchart: {
    family: "Processes and flows",
    icon: "M5.500 1.500h5V5h-5zM1.500 11h5v3.500h-5zM9.500 11h5v3.500h-5zM8 5v3M4 11V8h8v3",
    label: "Flowchart"
  },
  gantt: {
    family: "Plans and ideas",
    icon: "M1.500 2.500H8v2.500H1.500zM5 6.750h6v2.500H5zM9 11h5.500v2.500H9z",
    label: "Gantt chart"
  },
  gitGraph: {
    family: "Plans and ideas",
    icon: "M4 5.500v5M4 2a1.750 1.750 0 1 0 0 3.500A1.750 1.750 0 0 0 4 2M4 10.500A1.750 1.750 0 1 0 4 14a1.750 1.750 0 0 0 0-3.500M12 2a1.750 1.750 0 1 0 0 3.500A1.750 1.750 0 0 0 12 2M12 5.500C12 8.500 4 7 4 10.500",
    label: "Branch history"
  },
  journey: {
    family: "Processes and flows",
    icon: "M8 1.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M5 9.500c1.500 2 4.500 2 6 0M5.500 5.500V7M10.500 5.500V7",
    label: "User journey"
  },
  mindmap: {
    family: "Plans and ideas",
    icon: "M8 5.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M6 6.500 2 3.500M6 9.500l-4 3M10 6.500l4-3M10 9.500l4 3",
    label: "Mind map"
  },
  packet: {
    family: "Systems and data models",
    icon: "M1.500 4.500h13v7h-13zM5 4.500v7M10.500 4.500v7",
    label: "Data packet layout"
  },
  pie: {
    family: "Charts and numbers",
    icon: "M7 3a5.750 5.750 0 1 0 6 6H7zM10 1.500A5 5 0 0 1 14.500 6H10z",
    label: "Pie chart"
  },
  quadrantChart: {
    family: "Charts and numbers",
    icon: "M2 2h12v12H2zM8 2v12M2 8h12",
    label: "Quadrant chart"
  },
  requirementDiagram: {
    family: "Systems and data models",
    icon: "M1.500 4 3 5.500l3-3M1.500 11 3 12.500l3-3M8.500 4.500h6M8.500 11.500h6",
    label: "Requirements diagram"
  },
  sankey: {
    family: "Charts and numbers",
    icon: "M1.500 3.500h13M1.500 6.500c7 0 6 2 13 2M1.500 9.500c7 0 6 4 13 4",
    label: "Sankey diagram"
  },
  sequence: SEQUENCE_KIND,
  stateDiagram: {
    family: "Processes and flows",
    icon: "M1.500 8a2.250 2.250 0 1 0 4.500 0 2.250 2.250 0 0 0-4.500 0M10 8a2.250 2.250 0 1 0 4.500 0A2.250 2.250 0 0 0 10 8M4.500 4c2-2 5-2 7 0M11.500 12c-2 2-5 2-7 0",
    label: "State diagram"
  },
  timeline: {
    family: "Plans and ideas",
    icon: "M1.500 8h13M4 8V3.500M8 8v4.500M12 8V3.500",
    label: "Timeline"
  },
  xychart: {
    family: "Charts and numbers",
    icon: "M2 2v12h12M5.500 11V8M9 11V4.500M12.500 11V6.500",
    label: "Bar or line chart"
  },
  zenuml: SEQUENCE_KIND
};
