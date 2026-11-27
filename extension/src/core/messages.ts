import type { Nudge } from "./recommend";
import type { Lang } from "./taxonomy";

export type ToBackground =
  | { type: "prompt"; site: string; text: string; ts: number; firstResort: boolean }
  | { type: "copy"; site: string; ts: number }
  | { type: "nudgeResponse"; nudgeId: number; response: "accepted" | "dismissed" | "snoozed_category" | "disabled"; category: string | null };

export interface PromptReply {
  nudge: (Nudge & { id: number; message: string; why: string; lang: Lang; labels: Record<string, string> }) | null;
}
