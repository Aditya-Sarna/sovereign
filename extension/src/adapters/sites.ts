// Site adapters. Selectors change when sites redesign; each list is tried in order and
// generic fallbacks catch most chat UIs. Update here (and in test/capture.test.ts) when a site breaks.
export interface SiteAdapter {
  id: string;
  hosts: string[];
  prompt: string[];
  send: string[];
  response: string[];
}

const GENERIC_PROMPT = ["textarea", '[contenteditable="true"]', '[role="textbox"]'];
const GENERIC_SEND = ['button[type="submit"]', 'button[aria-label*="send" i]', 'button[data-testid*="send" i]'];

export const SITES: SiteAdapter[] = [
  {
    id: "chatgpt",
    hosts: ["chatgpt.com", "chat.openai.com"],
    prompt: ["#prompt-textarea", ...GENERIC_PROMPT],
    send: ['button[data-testid="send-button"]', ...GENERIC_SEND],
    response: ['[data-message-author-role="assistant"]'],
  },
  {
    id: "claude",
    hosts: ["claude.ai"],
    prompt: ['div.ProseMirror[contenteditable="true"]', ...GENERIC_PROMPT],
    send: ['button[aria-label*="send message" i]', ...GENERIC_SEND],
    response: [".font-claude-message", "[data-is-streaming]"],
  },
  {
    id: "gemini",
    hosts: ["gemini.google.com"],
    prompt: ['rich-textarea [contenteditable="true"]', ".ql-editor", ...GENERIC_PROMPT],
    send: ["button.send-button", ...GENERIC_SEND],
    response: ["model-response", "message-content"],
  },
  {
    id: "copilot",
    hosts: ["copilot.microsoft.com"],
    prompt: ["textarea#userInput", ...GENERIC_PROMPT],
    send: ['button[aria-label*="submit" i]', ...GENERIC_SEND],
    response: ['[data-content="ai-message"]'],
  },
  {
    id: "lechat",
    hosts: ["chat.mistral.ai"],
    prompt: GENERIC_PROMPT,
    send: GENERIC_SEND,
    response: ['[data-message-author-role="assistant"]', ".prose"],
  },
  {
    id: "deepseek",
    hosts: ["chat.deepseek.com"],
    prompt: ["textarea#chat-input", ...GENERIC_PROMPT],
    send: ['div[role="button"][aria-disabled="false"]', ...GENERIC_SEND],
    response: [".ds-markdown"],
  },
];

export function adapterFor(host: string): SiteAdapter | null {
  return SITES.find((s) => s.hosts.some((h) => host === h || host.endsWith("." + h))) ?? null;
}

