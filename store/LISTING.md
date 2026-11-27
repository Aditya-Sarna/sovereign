# Chrome Web Store submission

Everything needed to publish Sovereign. Upload `sovereign-chrome-1.0.0.zip` at
https://chrome.google.com/webstore/devconsole (a one-time US$5 developer registration is needed),
then copy the fields below.

## Store listing

**Name:** Sovereign — keep your own thinking

**Summary (132 characters max):**
Private, on-device feedback on how you use AI assistants. Keep the skills you want to keep. Nothing leaves your browser.

**Category:** Productivity → Workflow & planning

**Language:** English (the extension also includes Spanish, French and Chinese)

**Description:**

Sovereign notices how you use AI assistants: looking things up, learning with help, or handing the work over. You choose what you want to keep doing yourself, and it tells you, gently and rarely, when that starts to slip.

• Works on ChatGPT, Claude, Gemini, Copilot, Mistral Le Chat and DeepSeek
• A weekly review shows what you asked AI for and how it compares with your first week
• Gentle suggestions, such as "try a 2-minute outline first", only for the things you chose
• None in the first week, then at most two a day, and each is easy to switch off
• Never blocks anything

Private by design
• Each message is sorted on your device by a small built-in model. There is no server.
• Only the kind of message is stored, not the text (unless you choose to keep text for 7 days to check the labels).
• Export or delete everything at any time.

Available in English, Spanish, French and Chinese. Free and open source (MIT).

**Screenshots (1280×800):** `screenshot-1-weekly-review.png`, `screenshot-2-welcome.png`

**Website:** https://sovereign-ai-habits.vercel.app

**Privacy policy URL:** https://sovereign-ai-habits.vercel.app/privacy

## Privacy practices tab

**Single purpose:** Show people, privately on their own device, how they use AI chat assistants, so they can keep doing the kinds of work they want to do themselves.

**Permission justifications:**

- `alarms`: every few hours, deletes any message text the user chose to keep once it is more than 7 days old.
- Content script sites (chatgpt.com, chat.openai.com, claude.ai, gemini.google.com, copilot.microsoft.com, chat.mistral.ai, chat.deepseek.com): the content script reads the message the user sends on these sites, so it can be sorted on the device, and shows the occasional suggestion card. It runs on no other sites.

**Remote code:** No. All code and the model are inside the package.

**Data usage:** Sovereign does not collect or transmit any user data. Tick none of the data types. Certify that data is not sold, not used for unrelated purposes, and not used for creditworthiness.
