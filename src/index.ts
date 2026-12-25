export { useWhyRender } from "./hook";
export { compareProps } from "./compare";
export { formatRenderReport } from "./formatter";
export { isDevelopment } from "./environment";
export { RenderHistory, createRenderHistory } from "./history";
export type {
  ComparePropsOptions,
  ComparePropsResult,
  PropChange,
  PropChangeKind,
  RenderHistoryEntry,
  RenderRecord,
  WhyRenderLogger,
  WhyRenderOptions,
} from "./types";
