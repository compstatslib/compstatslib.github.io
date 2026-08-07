import type { Component } from "vue";
import type { ToolId } from "../tools/registry";
import Scatter3dCard from "./Scatter3dCard.vue";
import Moderation3dCard from "./Moderation3dCard.vue";
import PcaCard from "./PcaCard.vue";
import LogitCard from "./LogitCard.vue";
import RegressionCard from "./RegressionCard.vue";
import PcaSandboxCard from "./PcaSandboxCard.vue";
import LogitSandboxCard from "./LogitSandboxCard.vue";
import TTestCard from "./TTestCard.vue";
import SamplingCard from "./SamplingCard.vue";
import SampleCiCard from "./SampleCiCard.vue";
import MatrixInverseCard from "./MatrixInverseCard.vue";

/** Tool id → card component; the notebook and the workbench share it. */
export const TOOL_CARDS: Record<ToolId, Component> = {
  scatter3d: Scatter3dCard,
  moderation3d: Moderation3dCard,
  pca: PcaCard,
  logit: LogitCard,
  regression: RegressionCard,
  pcaSandbox: PcaSandboxCard,
  logitSandbox: LogitSandboxCard,
  tTest: TTestCard,
  sampling: SamplingCard,
  sampleCi: SampleCiCard,
  matrixInverse: MatrixInverseCard,
};
