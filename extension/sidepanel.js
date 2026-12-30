const PORTAL_URLS = [
  'http://localhost:5173/*',
  'http://localhost:5174/*',
  'http://127.0.0.1:5173/*',
  'http://127.0.0.1:5174/*',
];
const DEFAULT_OPEN_URL = 'http://localhost:5174/';

const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const connectBanner = document.getElementById('connectBanner');
const connectBannerText = document.getElementById('connectBannerText');
const openAppBtn = document.getElementById('openAppBtn');
const toolsBar = document.getElementById('toolsBar');
const welcomeCard = document.getElementById('welcomeCard');
const welcomeSubtitle = document.getElementById('welcomeSubtitle');
const messagesEl = document.getElementById('messages');
const chatArea = document.getElementById('chatArea');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const refreshBtn = document.getElementById('refreshBtn');
const clearBtn = document.getElementById('clearBtn');

let activeTabId = null;
let activeTabUrl = null;
let bridgeMode = null;
let registeredTools = [];
let aiSession = null;
let aiAvailable = false;

function scrollToBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text ?? '');
  return div.innerHTML;
}

function setStatus(connected, label) {
  statusDot.classList.toggle('online', connected);
  statusDot.classList.toggle('offline', !connected);
  statusText.textContent = label;
}

function isSensitiveField(name) {
  return /password|secret|token/i.test(name);
}

function addMessage(role, contentHtml, extraClass = '') {
  const el = document.createElement('div');
  el.className = `msg ${role} ${extraClass}`.trim();
  el.innerHTML = contentHtml;
  messagesEl.appendChild(el);
  scrollToBottom();
  return el;
}

function addTextMessage(role, text, extraClass = '') {
  return addMessage(role, escapeHtml(text), extraClass);
}

async function detectOnDeviceAI() {
  try {
    const api = globalThis.LanguageModel || globalThis.ai?.languageModel;
    if (!api) {
      aiAvailable = false;
      return;
    }

    if (typeof api.availability === 'function') {
      const state = await api.availability();
      aiAvailable = state === 'available' || state === 'readily';
    } else if (typeof api.capabilities === 'function') {
      const caps = await api.capabilities();
      aiAvailable = caps?.available === 'readily';
    }

    if (aiAvailable) {
      welcomeSubtitle.textContent =
        "I run on Chrome's built-in on-device model and connect to this portal's WebMCP tools. Every account or login action requires your confirmation.";
    }
  } catch {
    aiAvailable = false;
  }
}

async function ensureAiSession() {
  if (!aiAvailable) return null;
  if (aiSession) return aiSession;
  try {
    const api = globalThis.LanguageModel || globalThis.ai?.languageModel;
    if (!api) return null;
    const toolSummary = registeredTools
      .map((t) => `- ${t.name}: ${t.description}`)
      .join('\n');
    aiSession = await api.create({
      initialPrompts: [
        {
          role: 'system',
          content:
            `You are the Employee Portal WebMCP Assistant. Be concise and helpful.\n` +
            `Currently registered WebMCP tools:\n${toolSummary || '(none yet)'}\n` +
            `Never ask the user to type passwords into chat. Instead tell them to use the masked tool form.`,
        },
      ],
    });
    return aiSession;
  } catch {
    return null;
  }
}

function renderToolsBar() {
  toolsBar.innerHTML = '';
  if (!activeTabId || registeredTools.length === 0) {
    toolsBar.classList.add('hidden');
    return;
  }

  toolsBar.classList.remove('hidden');
  for (const tool of registeredTools) {
    const btn = document.createElement('button');
    btn.className = 'tool-badge';
    btn.type = 'button';
    btn.title = tool.description || tool.name;
    btn.innerHTML = `<span class="tool-badge-dot"></span><span>${escapeHtml(tool.name)}</span>`;
    btn.addEventListener('click', () => openToolForm(tool.name));
    toolsBar.appendChild(btn);
  }

  const modeTag = document.createElement('span');
  modeTag.className = 'tool-mode-tag';
  modeTag.textContent = bridgeMode === 'native' ? 'native WebMCP' : 'extension bridge';
  toolsBar.appendChild(modeTag);
}

async function findPortalTab() {
  const tabs = await chrome.tabs.query({ url: PORTAL_URLS });
  if (tabs.length === 0) return null;
  return tabs.find((t) => t.active) || tabs[0];
}

function sendTabMessage(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message, disconnected: true });
        return;
      }
      resolve(response || { ok: false, error: 'Empty response from content script.' });
    });
  });
}

async function connectToTab({ silent = false } = {}) {
  const tab = await findPortalTab();
  if (!tab || !tab.id) {
    activeTabId = null;
    activeTabUrl = null;
    bridgeMode = null;
    registeredTools = [];
    setStatus(false, 'No portal tab open');
    connectBanner.classList.remove('hidden');
    connectBannerText.innerHTML =
      `Open the Employee Portal at <strong>${escapeHtml(DEFAULT_OPEN_URL)}</strong> to connect.`;
    renderToolsBar();
    return false;
  }

  activeTabId = tab.id;
  activeTabUrl = tab.url || DEFAULT_OPEN_URL;
  connectBanner.classList.add('hidden');

  let res = await sendTabMessage(tab.id, { type: 'PING' });

  // If the tab was opened before the extension was installed/reloaded, inject scripts dynamically.
  if (!res.ok && res.disconnected) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['bridge.js'],
        world: 'MAIN',
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js'],
      });
      await new Promise((r) => setTimeout(r, 650));
      res = await sendTabMessage(tab.id, { type: 'PING' });
    } catch {
      // Ignore; user can reload the tab manually.
    }
  }

  if (!res.ok) {
    registeredTools = [];
    setStatus(false, 'Reload portal tab to connect');
    connectBanner.classList.remove('hidden');
    connectBannerText.innerHTML =
      `Connected tab found, but the WebMCP bridge isn't active yet. <strong>Reload the portal tab</strong> and click Refresh.`;
    renderToolsBar();
    if (!silent) {
      addTextMessage('assistant', res.error || 'Please reload the Employee Portal tab.', 'warn');
    }
    return false;
  }

  bridgeMode = res.mode || 'extension-bridge';
  registeredTools = Array.isArray(res.tools) ? res.tools : [];
  if (res.bridgeVersion !== 2) {
    setStatus(false, 'Hard refresh portal tab');
    connectBanner.classList.remove('hidden');
    connectBannerText.innerHTML =
      `An older WebMCP bridge is still loaded in this tab. Click <strong>↻ Reload</strong> on the extension in <code>chrome://extensions/</code>, then press <strong>Ctrl + Shift + R</strong> on the portal tab.`;
    if (!silent) {
      addTextMessage(
        'assistant',
        'Old bridge detected (v1). Please reload the extension in chrome://extensions/ and press Ctrl + Shift + R on the portal tab.',
        'warn'
      );
    }
  } else {
    const count = registeredTools.length;
    setStatus(true, count === 1 ? 'Connected · 1 tool' : `Connected · ${count} tools`);
  }
  renderToolsBar();
  return true;
}

function showToolsList() {
  if (!activeTabId) {
    addTextMessage(
      'assistant',
      `No Employee Portal tab is open. Click "Open portal" above to open ${DEFAULT_OPEN_URL}.`,
      'warn'
    );
    return;
  }

  if (registeredTools.length === 0) {
    addTextMessage(
      'assistant',
      'Connected to the Employee Portal, but no WebMCP tools are registered yet. Reload the portal tab after loading the extension so `use-webmcp-tool` can register tools.',
      'warn'
    );
    return;
  }

  const card = document.createElement('div');
  card.className = 'msg assistant';

  const title = document.createElement('div');
  title.className = 'msg-title';
  title.textContent = `Registered WebMCP Tools (${registeredTools.length})`;
  card.appendChild(title);

  const sub = document.createElement('div');
  sub.style.fontSize = '11.5px';
  sub.style.color = '#5c6862';
  sub.textContent =
    bridgeMode === 'native'
      ? 'Discovered via Chrome native document.modelContext.'
      : 'Discovered via extension WebMCP bridge (document.modelContext shim).';
  card.appendChild(sub);

  const list = document.createElement('div');
  list.className = 'tool-meta-list';

  for (const tool of registeredTools) {
    const item = document.createElement('div');
    item.className = 'tool-meta-card';

    const head = document.createElement('div');
    head.className = 'tool-meta-head';

    const nameEl = document.createElement('span');
    nameEl.className = 'tool-name';
    nameEl.textContent = tool.name;
    head.appendChild(nameEl);

    const runBtn = document.createElement('button');
    runBtn.className = 'tool-run-btn';
    runBtn.type = 'button';
    runBtn.textContent = 'Run';
    runBtn.addEventListener('click', () => openToolForm(tool.name));
    head.appendChild(runBtn);

    item.appendChild(head);

    if (tool.description) {
      const desc = document.createElement('p');
      desc.className = 'tool-desc';
      desc.textContent = tool.description;
      item.appendChild(desc);
    }

    if (tool.annotations?.consequentialHint) {
      const tag = document.createElement('span');
      tag.className = 'badge-tag';
      tag.textContent = 'Requires confirmation';
      item.appendChild(tag);
    }

    list.appendChild(item);
  }

  card.appendChild(list);
  messagesEl.appendChild(card);
  scrollToBottom();
}

function formatToolResultText(result) {
  if (!result) return { isError: false, text: '(empty response)' };
  const isError = Boolean(result.isError);
  const firstText = Array.isArray(result.content)
    ? result.content.map((c) => c?.text ?? '').filter(Boolean).join('\n')
    : '';
  if (!firstText) {
    return { isError, text: JSON.stringify(result, null, 2) };
  }
  try {
    const parsed = JSON.parse(firstText);
    return { isError, text: JSON.stringify(parsed, null, 2) };
  } catch {
    return { isError, text: firstText };
  }
}

function openToolForm(toolName) {
  const tool = registeredTools.find((t) => t.name === toolName);
  if (!tool) {
    if (!activeTabId) {
      addTextMessage('assistant', `Please open the Employee Portal first so I can connect to "${toolName}".`, 'warn');
    } else if (toolName === 'login') {
      addTextMessage(
        'assistant',
        'The "login" tool is not currently registered on this page. Reload the portal tab and click Refresh.',
        'warn'
      );
    } else {
      addTextMessage('assistant', `Tool "${toolName}" is not currently registered on this page.`, 'warn');
    }
    return;
  }

  const schema = tool.inputSchema || { type: 'object', properties: {} };
  const props = schema.properties || {};
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);

  const card = document.createElement('div');
  card.className = 'msg assistant';

  const header = document.createElement('div');
  header.className = 'msg-title';
  header.innerHTML = `<span class="tool-name">${escapeHtml(tool.name)}</span>`;
  if (tool.annotations?.consequentialHint) {
    const badge = document.createElement('span');
    badge.className = 'badge-tag';
    badge.textContent = 'Confirmation required';
    header.appendChild(badge);
  }
  card.appendChild(header);

  if (tool.description) {
    const desc = document.createElement('p');
    desc.className = 'tool-desc';
    desc.textContent = tool.description;
    card.appendChild(desc);
  }

  const form = document.createElement('form');
  form.className = 'tool-form';
  form.noValidate = true;

  const fieldInputs = new Map();

  for (const [key, def] of Object.entries(props)) {
    const wrap = document.createElement('div');
    wrap.className = 'field';

    const label = document.createElement('label');
    label.htmlFor = `tool-${tool.name}-${key}-${Date.now()}`;
    label.innerHTML = `${escapeHtml(key)}${required.has(key) ? ' <span class="req">*</span>' : ''}`;
    wrap.appendChild(label);

    let input;
    if (Array.isArray(def?.enum) && def.enum.length > 0) {
      input = document.createElement('select');
      for (const optionValue of def.enum) {
        const opt = document.createElement('option');
        opt.value = String(optionValue);
        opt.textContent = String(optionValue);
        if (def.default === optionValue) opt.selected = true;
        input.appendChild(opt);
      }
    } else {
      input = document.createElement('input');
      if (isSensitiveField(key)) {
        input.type = 'password';
        input.autocomplete = 'off';
      } else if (def?.format === 'email') {
        input.type = 'email';
      } else if (def?.format === 'date') {
        input.type = 'date';
      } else if (def?.type === 'number' || def?.type === 'integer') {
        input.type = 'number';
      } else {
        input.type = 'text';
      }
      if (def?.default !== undefined) {
        input.value = String(def.default);
      }
    }

    input.id = label.htmlFor;
    input.name = key;
    if (def?.description) {
      input.placeholder = key;
      const hint = document.createElement('div');
      hint.className = 'field-hint';
      hint.textContent = def.description;
      wrap.appendChild(input);
      wrap.appendChild(hint);
    } else {
      wrap.appendChild(input);
    }

    fieldInputs.set(key, input);
    form.appendChild(wrap);
  }

  const actions = document.createElement('div');
  actions.className = 'form-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn-secondary';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', () => {
    for (const [key, input] of fieldInputs.entries()) {
      if (isSensitiveField(key)) input.value = '';
    }
    card.remove();
    addTextMessage('assistant', `Cancelled ${tool.name}.`);
  });

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'btn-primary';
  submitBtn.textContent = `Run ${tool.name}`;

  actions.appendChild(cancelBtn);
  actions.appendChild(submitBtn);
  form.appendChild(actions);

  const wipeSensitiveInputs = () => {
    for (const [key, input] of fieldInputs.entries()) {
      if (isSensitiveField(key)) input.value = '';
    }
  };

  const executeToolRequest = async (args, confirmed) => {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Running…';

    const res = await sendTabMessage(activeTabId, {
      type: 'EXECUTE_TOOL',
      name: tool.name,
      args,
      confirmed,
    });

    // Clear sensitive values from DOM and in-memory args immediately.
    wipeSensitiveInputs();
    for (const key of Object.keys(args)) {
      if (isSensitiveField(key)) delete args[key];
    }

    submitBtn.disabled = false;
    submitBtn.textContent = `Run ${tool.name}`;

    if (!res.ok) {
      addMessage(
        'error',
        `<div class="msg-title">${escapeHtml(tool.name)} failed</div><pre>${escapeHtml(res.error || 'Unknown error')}</pre>`
      );
      return;
    }

    const formatted = formatToolResultText(res.result);
    addMessage(
      formatted.isError ? 'error' : 'assistant',
      `<div class="msg-title">${escapeHtml(tool.name)} ${formatted.isError ? 'error' : 'result'}</div><pre>${escapeHtml(formatted.text)}</pre>`
    );
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeTabId) {
      addTextMessage('assistant', 'Portal tab disconnected. Please refresh.', 'error');
      return;
    }

    const args = {};
    for (const [key, input] of fieldInputs.entries()) {
      const value = input.value;
      if (value === '' && !required.has(key)) continue;
      args[key] = value;
    }

    // Validate before asking for confirmation so users never confirm invalid inputs.
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for (const [key, def] of Object.entries(props)) {
      const val = typeof args[key] === 'string' ? args[key] : '';
      const trimmed = isSensitiveField(key) ? val : val.trim();
      if (required.has(key) && !trimmed) {
        addTextMessage('error', `Field "${key}" is required.`, 'error');
        return;
      }
      if (trimmed && def?.format === 'email' && !emailRegex.test(trimmed)) {
        addTextMessage('error', `Please enter a valid email address for "${key}".`, 'error');
        return;
      }
      if (trimmed && typeof def?.minLength === 'number' && trimmed.length < def.minLength) {
        addTextMessage('error', `"${key}" must be at least ${def.minLength} characters long.`, 'error');
        return;
      }
    }
    if (
      typeof args.password === 'string' &&
      typeof args.confirm_password === 'string' &&
      args.password !== args.confirm_password
    ) {
      addTextMessage('error', 'Password and Confirm Password do not match.', 'error');
      return;
    }

    const needsConfirmation =
      Boolean(tool.annotations?.consequentialHint) ||
      tool.name === 'create_account' ||
      tool.name === 'login';

    if (!needsConfirmation) {
      await executeToolRequest(args, false);
      return;
    }

    // Collect explicit user confirmation directly inside the Side Panel.
    submitBtn.disabled = true;
    cancelBtn.disabled = true;

    const confirmCard = document.createElement('div');
    confirmCard.className = 'msg confirm-card';

    const title = document.createElement('div');
    title.className = 'msg-title';
    title.innerHTML = `<span>Confirm <code class="tool-name">${escapeHtml(tool.name)}</code></span>`;
    confirmCard.appendChild(title);

    const note = document.createElement('p');
    note.className = 'confirm-note';
    note.textContent = 'Review these details before running this action:';
    confirmCard.appendChild(note);

    const summary = document.createElement('dl');
    summary.className = 'confirm-summary';
    for (const [key, value] of Object.entries(args)) {
      const dt = document.createElement('dt');
      dt.textContent = key;
      const dd = document.createElement('dd');
      dd.textContent = isSensitiveField(key) ? '••••••••' : String(value);
      summary.appendChild(dt);
      summary.appendChild(dd);
    }
    confirmCard.appendChild(summary);

    const confirmActions = document.createElement('div');
    confirmActions.className = 'form-actions';

    const denyBtn = document.createElement('button');
    denyBtn.type = 'button';
    denyBtn.className = 'btn-secondary';
    denyBtn.textContent = 'Cancel';

    const approveBtn = document.createElement('button');
    approveBtn.type = 'button';
    approveBtn.className = 'btn-primary';
    approveBtn.textContent = 'Confirm & Run';

    confirmActions.appendChild(denyBtn);
    confirmActions.appendChild(approveBtn);
    confirmCard.appendChild(confirmActions);

    denyBtn.addEventListener('click', () => {
      wipeSensitiveInputs();
      for (const key of Object.keys(args)) {
        if (isSensitiveField(key)) delete args[key];
      }
      confirmCard.remove();
      submitBtn.disabled = false;
      cancelBtn.disabled = false;
      addTextMessage('assistant', `Action "${tool.name}" was cancelled. Nothing was sent to the backend.`);
    });

    approveBtn.addEventListener('click', async () => {
      denyBtn.disabled = true;
      approveBtn.disabled = true;
      approveBtn.textContent = 'Running…';
      await executeToolRequest(args, true);
      confirmCard.remove();
      cancelBtn.disabled = false;
    });

    messagesEl.appendChild(confirmCard);
    scrollToBottom();
  });

  card.appendChild(form);
  messagesEl.appendChild(card);
  scrollToBottom();
}

async function handleUserPrompt(rawText) {
  const text = rawText.trim();
  if (!text) return;

  addTextMessage('user', text);
  const lower = text.toLowerCase();

  await connectToTab({ silent: true });

  if (/\b(tool|list|show|available|registered|schema)\b/.test(lower)) {
    showToolsList();
    return;
  }

  if (/\b(create|register|sign\s*up|new account)\b/.test(lower)) {
    openToolForm('create_account');
    return;
  }

  if (/\b(log\s*in|sign\s*in|authenticate)\b/.test(lower)) {
    openToolForm('login');
    return;
  }

  if (/\b(timesheet|log\s*hours|work\s*hours|add\s*hours)\b/.test(lower)) {
    openToolForm('add_timesheet');
    return;
  }

  const session = await ensureAiSession();
  if (session) {
    try {
      const reply = await session.prompt(text);
      addTextMessage('assistant', reply);
      return;
    } catch {
      // Fall back to concise built-in guidance below.
    }
  }

  addTextMessage(
    'assistant',
    'Try asking to "Show available tools", "Create an employee account", "Sign in to my account", or "Add a timesheet entry". You can also click any tool badge above.'
  );
}

// Event listeners
openAppBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: DEFAULT_OPEN_URL });
});

refreshBtn.addEventListener('click', async () => {
  await connectToTab({ silent: false });
});

clearBtn.addEventListener('click', () => {
  messagesEl.innerHTML = '';
  welcomeCard.classList.remove('hidden');
  if (aiSession && typeof aiSession.destroy === 'function') {
    try {
      aiSession.destroy();
    } catch {
      // ignore
    }
  }
  aiSession = null;
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const value = chatInput.value;
  if (!value.trim()) return;
  chatInput.value = '';
  await handleUserPrompt(value);
});

for (const chip of document.querySelectorAll('.chip')) {
  chip.addEventListener('click', async () => {
    const action = chip.getAttribute('data-action');
    const prompt = chip.getAttribute('data-prompt');
    await connectToTab({ silent: true });

    if (action && action.startsWith('tool:')) {
      const toolName = action.slice(5);
      addTextMessage('user', chip.textContent.trim());
      openToolForm(toolName);
      return;
    }

    if (prompt) {
      await handleUserPrompt(prompt);
    }
  });
}

// Keep status fresh when tabs switch or finish loading.
chrome.tabs.onActivated.addListener(() => {
  connectToTab({ silent: true });
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab?.url && /^https?:\/\/(localhost|127\.0\.0\.1):(5173|5174)\//.test(tab.url)) {
    setTimeout(() => connectToTab({ silent: true }), 400);
  }
});

// Initialize
detectOnDeviceAI();
connectToTab({ silent: true });
