export const STAGES = ["submitted", "researched", "evaluated", "approved", "in_progress", "shipped"] as const;
export type Stage = (typeof STAGES)[number];
export type Status = Stage | "declined";

export const STAGE_LABEL: Record<Status, string> = {
  submitted: "Submitted", researched: "Researched", evaluated: "Evaluated", approved: "Approved",
  in_progress: "In progress", shipped: "Shipped", declined: "Declined",
};

/** One continuous bar. Steps before the current one get check marks; current is bold.
 *  Shipped fills it; Declined turns it red, stopped where the request was. */
export function progress(status: Status, lastActive: Stage) {
  const at = status === "declined" ? lastActive : status;
  const i = STAGES.indexOf(at);
  return {
    fill: (i + 1) / STAGES.length,
    tone: status === "declined" ? "declined" : status === "shipped" ? "shipped" : "open",
    steps: STAGES.map((s, j) => ({ stage: s, label: STAGE_LABEL[s], done: j < i || status === "shipped", current: j === i && status !== "shipped" })),
  } as const;
}

export const requestRef = (n: number) => `FR-${n}`;
