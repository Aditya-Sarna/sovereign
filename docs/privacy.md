# Privacy

**Sovereign has no server.** Classification, storage and nudges all happen in your browser.

| Question | Answer |
| --- | --- |
| What does it read? | The text of the message *you* send on supported AI sites, at the moment you send it. It does not read the assistant's replies, except to notice that you copied from one (it records that a copy happened, not what was copied). |
| What does it store? | For each message: time, site, category, confidence, language, length, and two yes/no flags (first resort, own draft included). Message text is **not** stored unless you turn on "Keep my message text for 7 days"; then it is deleted after 7 days, or immediately when you turn the setting off. |
| Where? | IndexedDB inside the extension, on this device only. |
| What leaves the device? | Nothing. The only network request is loading the bundled model file from the extension package itself. CI checks every build for remote URLs, `XMLHttpRequest`, `WebSocket` and `sendBeacon`; the manifest's content security policy forbids connections to anything but the extension (`connect-src 'self'`). |
| Permissions | `alarms` (to purge old text) and content scripts on the six supported AI sites. No `<all_urls>`, no `tabs`, no `storage` sync, no remote code. |
| Export / delete | Dashboard → Your data: full JSON export, a text-free pilot summary, and delete-all. |
| Who else can see it? | Other extensions and the AI site itself can already see what you type there. Sovereign adds no new exposure. Its nudge is drawn in a closed shadow root, so the page cannot read it. |
