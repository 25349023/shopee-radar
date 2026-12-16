(function initShopeeRadarContent() {
  "use strict";

  const ext = globalThis.browser ?? globalThis.chrome;
  const { STORAGE_KEY, CRITERIA, normalizeSettings, getMatchingCriteriaIds } =
    globalThis.ShopeeRadar;

  const PRODUCT_BOX_SELECTOR =
    'li.shopee-search-item-result__item, li[data-sqe="item"]';
  const HIDDEN_ATTR = "data-shopee-radar-hidden";

  let currentSettings = normalizeSettings(null);
  let filterTimer = null;

  /**
   * Apply current filter settings to all product boxes on the page and
   * return aggregate counts.
   *
   * @returns {{ total: number, hidden: number, visible: number, matchedByCriterion: Record<string, number> }}
   */
  function applyFilters() {
    const items = document.querySelectorAll(PRODUCT_BOX_SELECTOR);
    const matchedByCriterion = {};
    for (const criterion of CRITERIA) {
      matchedByCriterion[criterion.id] = 0;
    }

    let hidden = 0;
    for (const item of items) {
      const matchedIds = getMatchingCriteriaIds(item);
      let shouldHide = false;
      for (const id of matchedIds) {
        matchedByCriterion[id] += 1;
        if (currentSettings[id]) {
          shouldHide = true;
        }
      }
      if (shouldHide) {
        hidden += 1;
        if (item.getAttribute(HIDDEN_ATTR) !== "true") {
          item.setAttribute(HIDDEN_ATTR, "true");
        }
      } else if (item.hasAttribute(HIDDEN_ATTR)) {
        item.removeAttribute(HIDDEN_ATTR);
      }
    }

    return {
      total: items.length,
      hidden,
      visible: items.length - hidden,
      matchedByCriterion,
    };
  }

  /**
   * Coalesce rapid DOM mutations from Shopee SPA rendering into a single pass.
   */
  function scheduleFilterPass() {
    if (filterTimer !== null) {
      return;
    }
    filterTimer = setTimeout(() => {
      filterTimer = null;
      applyFilters();
    }, 50);
  }

  /**
   * Load persisted criteria settings from extension storage.
   *
   * @returns {Promise<void>}
   */
  async function loadSettings() {
    if (!ext || !ext.storage || !ext.storage.local) {
      currentSettings = normalizeSettings(null);
      return;
    }
    try {
      const stored = await ext.storage.local.get(STORAGE_KEY);
      currentSettings = normalizeSettings(stored ? stored[STORAGE_KEY] : null);
    } catch (_err) {
      currentSettings = normalizeSettings(null);
    }
  }

  function observeDomChanges() {
    const target = document.body || document.documentElement;
    if (!target) {
      return;
    }
    const observer = new MutationObserver(() => {
      scheduleFilterPass();
    });
    observer.observe(target, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-label"],
    });
  }

  function registerListeners() {
    if (ext && ext.storage && ext.storage.onChanged) {
      ext.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== "local" || !changes[STORAGE_KEY]) {
          return;
        }
        currentSettings = normalizeSettings(changes[STORAGE_KEY].newValue);
        applyFilters();
      });
    }

    if (ext && ext.runtime && ext.runtime.onMessage) {
      ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (!message || typeof message !== "object") {
          return false;
        }
        if (message.type === "getStats") {
          loadSettings()
            .then(() => sendResponse(applyFilters()))
            .catch(() => sendResponse(null));
          return true;
        }
        return false;
      });
    }

    window.addEventListener("popstate", scheduleFilterPass);
    window.addEventListener("hashchange", scheduleFilterPass);
  }

  async function init() {
    await loadSettings();
    applyFilters();
    observeDomChanges();
    registerListeners();
  }

  init();
})();
