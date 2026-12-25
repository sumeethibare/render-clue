export type PropChangeKind =
  | "added"
  | "removed"
  | "value-changed"
  | "reference-changed";

export interface PropChange {
  key: string;
  kind: PropChangeKind;
  previousType: string;
  nextType: string;
  previousSummary: string;
  nextSummary: string;
  shallowEqual?: boolean;
  note?: string;
}

export interface ComparePropsOptions {
  ignore?: readonly string[];
  include?: readonly string[];
}

export interface ComparePropsResult {
  changes: PropChange[];
  trackedCount: number;
  changedCount: number;
  ignoredKeys: string[];
}

export interface RenderRecord {
  componentName: string;
  renderCount: number;
  timestamp: number;
  changes: PropChange[];
  trackedCount: number;
  hasChanges: boolean;
  inferredReason: string;
  strictModeNote?: string;
  durationSinceLastRenderMs?: number;
}

export type RenderHistoryEntry = Readonly<RenderRecord>;

export type WhyRenderLogger = (message: string, entry: RenderRecord) => void;

export interface WhyRenderOptions {
  ignore?: readonly string[];
  include?: readonly string[];
  enabled?: boolean;
  logUnchanged?: boolean;
  maxHistory?: number;
  logger?: WhyRenderLogger;
  onRender?: (entry: RenderRecord) => void;
  strictModeHint?: boolean;
}
