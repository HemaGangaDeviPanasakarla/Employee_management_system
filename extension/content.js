// ISOLATED-world content script relaying messages between Side Panel and MAIN-world bridge.js.
(() => {
  if (window.__EMP_WEBMCP_CONTENT_READY__) return;
  window.__EMP_WEBMCP_CONTENT_READY__ = true;

  const CHANNEL_REQ = 'EMP_WEBMCP_EXT_REQUEST';
  const CHANNEL_RES = 'EMP_WEBMCP_EXT_RESPONSE';
  const pending = new Map();

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.channel !== CHANNEL_RES || typeof data.id !== 'string') return;

    const entry = pending.get(data.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(data.id);
    entry.resolve(data);
  });

  function sendToBridge(type, payload = {}) {
    return new Promise((resolve) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ ok: false, error: 'Timed out waiting for the WebMCP page bridge.' });
      }, 12000);

      pending.set(id, { resolve, timer });
      window.postMessage(
        { channel: CHANNEL_REQ, id, type, ...payload },
        window.location.origin
      );
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return false;

    if (message.type === 'PING' || message.type === 'LIST_TOOLS') {
      sendToBridge(message.type).then(sendResponse);
      return true;
    }

    if (message.type === 'EXECUTE_TOOL') {
      // Do not log message.args to avoid exposing passwords.
      sendToBridge('EXECUTE_TOOL', {
        name: message.name,
        args: message.args,
        confirmed: Boolean(message.confirmed),
      }).then(sendResponse);
      return true;
    }

    return false;
  });
})();
