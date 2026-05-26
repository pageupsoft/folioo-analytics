(function (root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }

  if (root) {
    root.FoliooTemplateAnalyticsTracker = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const SESSION_STORAGE_KEY = 'folioo.analytics.sessionId';
  const PENDING_QUEUE_STORAGE_KEY = 'folioo.analytics.pendingTemplateEvents';
  const ACCESS_TOKEN_STORAGE_KEY = 'access_token';
  const TEMPLATE_PATH_PATTERN = /^\/templates\/([^/?#]+)\/?$/i;
  const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function safeParseJson(value, fallbackValue) {
    try {
      return JSON.parse(value);
    } catch (error) {
      return fallbackValue;
    }
  }

  function getNow() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }

    return Date.now();
  }

  function createId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }

    return `session-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function getOrCreateSessionId() {
    try {
      const existing = sessionStorage.getItem(SESSION_STORAGE_KEY);

      if (existing) {
        return existing;
      }

      const created = createId();
      sessionStorage.setItem(SESSION_STORAGE_KEY, created);
      return created;
    } catch (error) {
      return createId();
    }
  }

  function readPendingQueue() {
    try {
      const rawValue = localStorage.getItem(PENDING_QUEUE_STORAGE_KEY);

      if (!rawValue) {
        return [];
      }

      const parsed = safeParseJson(rawValue, []);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function writePendingQueue(queue) {
    try {
      if (!queue || queue.length === 0) {
        localStorage.removeItem(PENDING_QUEUE_STORAGE_KEY);
        return;
      }

      localStorage.setItem(PENDING_QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch (error) {
      /* Ignore storage failures. */
    }
  }

  function enqueuePendingPayload(payload) {
    const queue = readPendingQueue();
    queue.push(payload);
    writePendingQueue(queue);
  }

  function normalizeUrl(inputUrl) {
    return new URL(inputUrl, window.location.origin);
  }

  function decodeBase64Url(value) {
    const normalizedValue = value.replace(/-/g, '+').replace(/_/g, '/');
    const paddedValue = normalizedValue.padEnd(Math.ceil(normalizedValue.length / 4) * 4, '=');

    return atob(paddedValue);
  }

  function parseJwtPayload(token) {
    if (typeof token !== 'string') {
      return null;
    }

    const tokenParts = token.split('.');

    if (tokenParts.length < 2) {
      return null;
    }

    try {
      return safeParseJson(decodeBase64Url(tokenParts[1]), null);
    } catch (error) {
      return null;
    }
  }

  function getAccessTokenPayload() {
    try {
      const accessToken = localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);

      if (!accessToken) {
        return null;
      }

      return parseJwtPayload(accessToken);
    } catch (error) {
      return null;
    }
  }

  function findMetaContent(selector) {
    const element = document.querySelector(selector);
    const value = element ? element.getAttribute('content') : null;

    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  function extractUuidFromText(value) {
    if (typeof value !== 'string') {
      return null;
    }

    const matchedValue = value.match(UUID_PATTERN);
    return matchedValue ? matchedValue[0] : null;
  }

  function getTemplateIdFromMetaTags() {
    const candidates = [
      findMetaContent('meta[property="og:image"]'),
      findMetaContent('meta[name="twitter:image"]'),
      findMetaContent('meta[property="og:url"]'),
      findMetaContent('meta[name="twitter:url"]'),
    ];

    for (const candidate of candidates) {
      const templateId = extractUuidFromText(candidate);

      if (templateId) {
        return templateId;
      }
    }

    return null;
  }

  function getTemplateMatch(url) {
    return url.pathname.match(TEMPLATE_PATH_PATTERN);
  }

  function isTemplateDetailUrl(url) {
    return Boolean(getTemplateMatch(url));
  }

  function getTemplateSlug(url) {
    const match = getTemplateMatch(url);
    return match ? match[1] : null;
  }

  function getDefaultUserId(user) {
    if (!user || typeof user !== 'object') {
      return null;
    }

    if (typeof user.subscriber_id === 'string' && user.subscriber_id.trim()) {
      return user.subscriber_id.trim();
    }

    if (typeof user.id === 'string' && user.id.trim()) {
      return user.id.trim();
    }

    if (typeof user.user_id === 'string' && user.user_id.trim()) {
      return user.user_id.trim();
    }

    if (typeof user.id === 'number' && Number.isFinite(user.id)) {
      return String(user.id);
    }

    if (typeof user.user_id === 'number' && Number.isFinite(user.user_id)) {
      return String(user.user_id);
    }

    if (typeof user.subscriber_id === 'number' && Number.isFinite(user.subscriber_id)) {
      return String(user.subscriber_id);
    }

    return null;
  }

  function normalizeTemplateId(value) {
    if (value === undefined || value === null) {
      return null;
    }

    if (typeof value !== 'string') {
      return null;
    }

    const trimmedValue = value.trim();
    return UUID_PATTERN.test(trimmedValue) ? trimmedValue : null;
  }

  function createTracker(userOptions) {
    const options = {
      analyticsEndpoint: '/analytics/event',
      eventType: 'template_page_duration',
      minimumDurationMs: 1000,
      includeCredentials: false,
      metadata: {},
      getCurrentUser() {
        const tokenPayload = getAccessTokenPayload();

        if (!tokenPayload || typeof tokenPayload.sub !== 'string' || !tokenPayload.sub.trim()) {
          return null;
        }

        return {
          id: tokenPayload.sub.trim(),
          session_id:
            typeof tokenPayload.sid === 'string' && tokenPayload.sid.trim()
              ? tokenPayload.sid.trim()
              : null,
        };
      },
      getTemplateId() {
        return getTemplateIdFromMetaTags();
      },
      getSessionId() {
        const tokenPayload = getAccessTokenPayload();

        if (tokenPayload && typeof tokenPayload.sid === 'string' && tokenPayload.sid.trim()) {
          return tokenPayload.sid.trim();
        }

        return getOrCreateSessionId();
      },
      ...userOptions,
    };

    const state = {
      sessionId: String(options.getSessionId()),
      activeView: null,
      lastObservedHref: window.location.href,
      started: false,
      destroyed: false,
      originals: null,
      listeners: [],
    };

    function addListener(target, eventName, handler, eventOptions) {
      target.addEventListener(eventName, handler, eventOptions);
      state.listeners.push(() => target.removeEventListener(eventName, handler, eventOptions));
    }

    function getCurrentUser() {
      try {
        return options.getCurrentUser();
      } catch (error) {
        return null;
      }
    }

    function getCurrentUserId() {
      return getDefaultUserId(getCurrentUser());
    }

    function getTemplateId(context) {
      try {
        return options.getTemplateId(context) || null;
      } catch (error) {
        return null;
      }
    }

    function getTrackableContext(inputUrl) {
      const url = normalizeUrl(inputUrl);
      const userId = getCurrentUserId();

      if (!userId || !isTemplateDetailUrl(url)) {
        return null;
      }

      const templateSlug = getTemplateSlug(url);
      const context = {
        url,
        userId,
        sessionId: state.sessionId,
        templateSlug,
      };

      return {
        url,
        userId,
        templateSlug,
        templateId: normalizeTemplateId(getTemplateId(context)),
      };
    }

    function startTracking(inputUrl) {
      const context = getTrackableContext(inputUrl);
      state.lastObservedHref = normalizeUrl(inputUrl).href;

      if (!context) {
        state.activeView = null;
        return;
      }

      state.activeView = {
        href: context.url.href,
        pathWithQuery: `${context.url.pathname}${context.url.search}`,
        templateSlug: context.templateSlug,
        templateId: context.templateId,
        userId: context.userId,
        visibleStartedAt: document.visibilityState === 'hidden' ? null : getNow(),
        accumulatedDurationMs: 0,
        pageEnteredAt: new Date().toISOString(),
      };
    }

    function pauseTracking() {
      if (!state.activeView || state.activeView.visibleStartedAt === null) {
        return;
      }

      state.activeView.accumulatedDurationMs += getNow() - state.activeView.visibleStartedAt;
      state.activeView.visibleStartedAt = null;
    }

    function resumeTracking() {
      if (!state.activeView || document.visibilityState === 'hidden' || state.activeView.visibleStartedAt !== null) {
        return;
      }

      state.activeView.visibleStartedAt = getNow();
    }

    function getActiveDurationMs() {
      if (!state.activeView) {
        return 0;
      }

      let durationMs = state.activeView.accumulatedDurationMs;

      if (state.activeView.visibleStartedAt !== null) {
        durationMs += getNow() - state.activeView.visibleStartedAt;
      }

      return Math.max(0, Math.round(durationMs));
    }

    function buildPayload(reason) {
      if (!state.activeView) {
        return null;
      }

      const durationMs = getActiveDurationMs();

      if (durationMs < options.minimumDurationMs) {
        return null;
      }

      return {
        subscriber_id: state.activeView.userId,
        template_id: state.activeView.templateId,
        session_id: state.sessionId,
        event_type: options.eventType,
        url: state.activeView.pathWithQuery,
        duration_ms: durationMs,
        metadata: {
          ...options.metadata,
          template_slug: state.activeView.templateSlug,
          duration_seconds: Number((durationMs / 1000).toFixed(3)),
          reason,
          page_entered_at: state.activeView.pageEnteredAt,
          page_left_at: new Date().toISOString(),
        },
      };
    }

    async function postJson(payload, preferBeacon) {
      const body = JSON.stringify(payload);

      if (preferBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const beaconBody = new Blob([body], { type: 'application/json' });
        const accepted = navigator.sendBeacon(options.analyticsEndpoint, beaconBody);

        if (accepted) {
          return true;
        }
      }

      try {
        const response = await fetch(options.analyticsEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body,
          keepalive: true,
          credentials: options.includeCredentials ? 'include' : 'same-origin',
        });

        return response.ok;
      } catch (error) {
        return false;
      }
    }

    async function flushPendingQueue() {
      const queue = readPendingQueue();

      if (queue.length === 0) {
        return;
      }

      const remaining = [];

      for (const payload of queue) {
        const delivered = await postJson(payload, false);

        if (!delivered) {
          remaining.push(payload);
        }
      }

      writePendingQueue(remaining);
    }

    function clearActiveView() {
      state.activeView = null;
    }

    function flushActiveView(reason, preferBeacon) {
      if (!state.activeView) {
        return;
      }

      pauseTracking();

      const payload = buildPayload(reason);
      clearActiveView();

      if (!payload) {
        return;
      }

      postJson(payload, preferBeacon).then((delivered) => {
        if (!delivered) {
          enqueuePendingPayload(payload);
        }
      });
    }

    function handleUrlChange(inputUrl, reason) {
      const nextUrl = normalizeUrl(inputUrl);
      const currentHref = state.lastObservedHref;

      if (currentHref === nextUrl.href) {
        return;
      }

      flushActiveView(reason, false);
      startTracking(nextUrl.href);
    }

    function patchHistoryMethods() {
      const originalPushState = history.pushState;
      const originalReplaceState = history.replaceState;

      state.originals = {
        pushState: originalPushState,
        replaceState: originalReplaceState,
      };

      history.pushState = function pushStatePatched(stateArg, title, url) {
        const nextUrl = url ? normalizeUrl(url).href : window.location.href;
        const result = originalPushState.apply(this, arguments);

        handleUrlChange(nextUrl, 'push_state');

        return result;
      };

      history.replaceState = function replaceStatePatched(stateArg, title, url) {
        const nextUrl = url ? normalizeUrl(url).href : window.location.href;
        const result = originalReplaceState.apply(this, arguments);

        handleUrlChange(nextUrl, 'replace_state');

        return result;
      };
    }

    function restoreHistoryMethods() {
      if (!state.originals) {
        return;
      }

      history.pushState = state.originals.pushState;
      history.replaceState = state.originals.replaceState;
      state.originals = null;
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        pauseTracking();
        return;
      }

      if (!state.activeView) {
        startTracking(window.location.href);
        return;
      }

      resumeTracking();
    }

    function start() {
      if (state.started || state.destroyed) {
        return trackerApi;
      }

      state.started = true;

      patchHistoryMethods();
      addListener(window, 'popstate', () => handleUrlChange(window.location.href, 'pop_state'));
      addListener(document, 'visibilitychange', handleVisibilityChange);
      addListener(window, 'pagehide', () => flushActiveView('pagehide', true));
      addListener(window, 'beforeunload', () => flushActiveView('beforeunload', true));
      addListener(window, 'online', () => {
        void flushPendingQueue();
      });

      void flushPendingQueue();
      startTracking(window.location.href);

      return trackerApi;
    }

    function stop() {
      if (state.destroyed) {
        return;
      }

      flushActiveView('tracker_stopped', false);
      restoreHistoryMethods();

      while (state.listeners.length > 0) {
        const removeListener = state.listeners.pop();
        removeListener();
      }

      state.destroyed = true;
      state.started = false;
    }

    function refresh() {
      flushActiveView('tracker_refresh', false);
      startTracking(window.location.href);
    }

    const trackerApi = {
      start,
      stop,
      refresh,
      flush(reason) {
        flushActiveView(reason || 'manual_flush', false);
      },
      getState() {
        if (!state.activeView) {
          return null;
        }

        return {
          ...state.activeView,
          sessionId: state.sessionId,
          durationMs: getActiveDurationMs(),
        };
      },
    };

    return trackerApi;
  }

  return {
    createTracker,
    init(options) {
      return createTracker(options).start();
    },
  };
});
