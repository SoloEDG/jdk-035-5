import type { DiversionStatus, MismatchReason } from "../model/types";

export const mismatchReasonLabels: Record<MismatchReason, string> = {
  position: "旋转后位置不符",
  orientation: "方向不符",
  phase: "出现阶段不符"
};

export const mismatchReasonShort: Record<MismatchReason, string> = {
  position: "位",
  orientation: "向",
  phase: "阶"
};

export const diversionStatusLabels: Record<DiversionStatus, string> = {
  idle: "等待相位观察",
  reroute: "一致 · 守卫改道",
  "withhold-incoherent": "多段混杂 · 不予改道",
  "withhold-unreal": "仅剪影 · 不予改道"
};
