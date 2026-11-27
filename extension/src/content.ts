// Content script: captures the user's prompts on supported sites and shows nudges.
import { attach } from "./adapters/capture";
import { adapterFor } from "./adapters/sites";
import type { PromptReply, ToBackground } from "./core/messages";
import { showToast } from "./ui/toast";

const site = adapterFor(location.host);
if (site) {
  const send = (m: ToBackground) => chrome.runtime.sendMessage(m) as Promise<PromptReply | undefined>;
  attach(
    document,
    window,
    site,
    async (p) => {
      try {
        const reply = await send({ type: "prompt", site: site.id, text: p.text, ts: p.ts, firstResort: p.firstResort });
        if (reply?.nudge) {
          const n = reply.nudge;
          showToast(document, n, (response) =>
            send({ type: "nudgeResponse", nudgeId: n.id, response, category: n.category }),
          );
        }
      } catch {
        /* extension reloaded or background asleep: never break the page */
      }
    },
    () => {
      send({ type: "copy", site: site.id, ts: Date.now() }).catch(() => undefined);
    },
  );
}
