// MAIN-world WebMCP bridge.
// If the browser exposes native document.modelContext (with getTools/executeTool),
// we use it directly. If not, we provide a minimal spec-shaped shim so
// `use-webmcp-tool` can still register tools and the Side Panel can invoke them.
(() => {
  if (window.__EMP_WEBMCP_BRIDGE_READY__) return;
  window.__EMP_WEBMCP_BRIDGE_READY__ = true;

  const CHANNEL_REQ = 'EMP_WEBMCP_EXT_REQUEST';
  const CHANNEL_RES = 'EMP_WEBMCP_EXT_RESPONSE';

  // Local mirror of tools registered via registerTool (used for shimmed browsers
  // and as fallback if a native build doesn't expose getTools/executeTool).
  const registry = new Map();
  let mode = 'extension-bridge';

  function cloneMetadata(tool) {
    return {
      name: String(tool.name),
      description: String(tool.description || ''),
      inputSchema: tool.inputSchema ? JSON.parse(JSON.stringify(tool.inputSchema)) : { type: 'object', properties: {} },
      annotations: tool.annotations ? JSON.parse(JSON.stringify(tool.annotations)) : {},
    };
  }

  function normalizeResult(value) {
    if (value && typeof value === 'object' && Array.isArray(value.content)) {
      return value;
    }
    if (value === undefined || value === null) {
      return { content: [] };
    }
    if (typeof value === 'string') {
      return { content: [{ type: 'text', text: value }] };
    }
    try {
      return { content: [{ type: 'text', text: JSON.stringify(value) }] };
    } catch {
      return { content: [{ type: 'text', text: String(value) }] };
    }
  }

  function installShim() {
    const modelContext = {
      async registerTool(definition, options = {}) {
        if (!definition || typeof definition.name !== 'string' || typeof definition.execute !== 'function') {
          throw new TypeError('registerTool requires a name and an execute function.');
        }

        const signal = options?.signal;
        if (signal?.aborted) {
          throw new DOMException('Registration aborted.', 'AbortError');
        }

        const entry = {
          name: definition.name,
          description: definition.description || '',
          inputSchema: definition.inputSchema || { type: 'object', properties: {} },
          outputSchema: definition.outputSchema,
          annotations: definition.annotations || {},
          execute: definition.execute,
        };

        registry.set(entry.name, entry);

        if (signal && typeof signal.addEventListener === 'function') {
          const onAbort = () => {
            if (registry.get(entry.name) === entry) {
              registry.delete(entry.name);
            }
          };
          signal.addEventListener('abort', onAbort, { once: true });
        }
      },

      async getTools() {
        return Array.from(registry.values())
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(cloneMetadata);
      },

      async executeTool(name, args) {
        const tool = registry.get(name);
        if (!tool) {
          throw new Error(`Tool "${name}" is not registered on this page.`);
        }
        const controller = new AbortController();
        const result = await tool.execute(args ?? {}, { signal: controller.signal });
        return normalizeResult(result);
      },
    };

    try {
      Object.defineProperty(document, 'modelContext', {
        value: modelContext,
        configurable: true,
        writable: true,
      });
    } catch {
      document.modelContext = modelContext;
    }
  }

  function attachNativeObserver(nativeContext) {
    mode = 'native';

    if (typeof nativeContext.registerTool === 'function') {
      const originalRegister = nativeContext.registerTool.bind(nativeContext);
      nativeContext.registerTool = function patchedRegisterTool(definition, options) {
        if (definition && typeof definition.name === 'string' && typeof definition.execute === 'function') {
          const signal = options?.signal;
          const entry = {
            name: definition.name,
            description: definition.description || '',
            inputSchema: definition.inputSchema || { type: 'object', properties: {} },
            outputSchema: definition.outputSchema,
            annotations: definition.annotations || {},
            execute: definition.execute,
          };
          if (!signal?.aborted) {
            registry.set(entry.name, entry);
            if (signal && typeof signal.addEventListener === 'function') {
              signal.addEventListener(
                'abort',
                () => {
                  if (registry.get(entry.name) === entry) {
                    registry.delete(entry.name);
                  }
                },
                { once: true }
              );
            }
          }
        }
        return originalRegister(definition, options);
      };
    }
  }

  if (document.modelContext && typeof document.modelContext.registerTool === 'function') {
    attachNativeObserver(document.modelContext);
  } else {
    installShim();
  }

  const BRIDGE_VERSION = 2;

  async function listTools() {
    const mc = document.modelContext;
    if (mode === 'native' && mc && typeof mc.getTools === 'function') {
      try {
        const nativeTools = await mc.getTools();
        if (Array.isArray(nativeTools) && nativeTools.length > 0) {
          return nativeTools.map((t) => {
            const meta = cloneMetadata(t);
            const mirrored = registry.get(meta.name);
            if (mirrored?.annotations && Object.keys(meta.annotations).length === 0) {
              meta.annotations = JSON.parse(JSON.stringify(mirrored.annotations));
            }
            return meta;
          });
        }
      } catch {
        // Fall through to local mirror.
      }
    }
    return Array.from(registry.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(cloneMetadata);
  }

  async function executeTool(name, args, confirmed = false) {
    // Pass single-use confirmation state when the user explicitly clicked
    // "Confirm & Run" inside the Side Panel UI.
    if (confirmed) {
      window.__EMP_WEBMCP_SIDEPANEL_CONFIRM__ = { name, ts: Date.now() };
    }

    try {
      const mc = document.modelContext;
      if (mode === 'native' && mc && typeof mc.executeTool === 'function') {
        try {
          // Chrome native executeTool requires a Tool object from getTools(), not a string name.
          let toolObj = null;
          if (typeof mc.getTools === 'function') {
            const nativeTools = await mc.getTools();
            if (Array.isArray(nativeTools)) {
              toolObj = nativeTools.find((t) => t && t.name === name) || null;
            }
          }
          if (toolObj) {
            const res = await mc.executeTool(toolObj, args ?? {});
            return normalizeResult(res);
          }
        } catch (err) {
          // If native executeTool failed and we don't have a mirrored copy, rethrow the error.
          if (!registry.has(name)) {
            throw err;
          }
        }
      }

      const tool = registry.get(name);
      if (!tool) {
        throw new Error(`Tool "${name}" is not registered on this page.`);
      }
      const controller = new AbortController();
      const res = await tool.execute(args ?? {}, { signal: controller.signal });
      return normalizeResult(res);
    } finally {
      delete window.__EMP_WEBMCP_SIDEPANEL_CONFIRM__;
    }
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.channel !== CHANNEL_REQ || typeof data.id !== 'string') return;

    const reply = (payload) => {
      window.postMessage(
        { channel: CHANNEL_RES, id: data.id, ...payload },
        window.location.origin
      );
    };

    try {
      if (data.type === 'PING') {
        const tools = await listTools();
        reply({ ok: true, mode, bridgeVersion: BRIDGE_VERSION, url: window.location.href, tools });
        return;
      }

      if (data.type === 'LIST_TOOLS') {
        const tools = await listTools();
        reply({ ok: true, mode, bridgeVersion: BRIDGE_VERSION, tools });
        return;
      }

      if (data.type === 'EXECUTE_TOOL') {
        const result = await executeTool(data.name, data.args, Boolean(data.confirmed));
        reply({ ok: true, result });
        return;
      }

      reply({ ok: false, error: `Unknown bridge request type: ${data.type}` });
    } catch (err) {
      reply({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
})();
