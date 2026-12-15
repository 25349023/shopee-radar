(function initShopeeRadarPopup() {
  "use strict";

  const ext = globalThis.browser ?? globalThis.chrome;
  const { STORAGE_KEY, CRITERIA, normalizeSettings } = globalThis.ShopeeRadar;

  const criteriaListEl = document.getElementById("criteria-list");
  const statusTextEl = document.getElementById("status-text");

  let currentSettings = normalizeSettings(null);
  const countBadgeMap = new Map();

  async function loadSettings() {
    if (!ext || !ext.storage || !ext.storage.local) {
      return normalizeSettings(null);
    }
    try {
      const stored = await ext.storage.local.get(STORAGE_KEY);
      return normalizeSettings(stored ? stored[STORAGE_KEY] : null);
    } catch (_err) {
      return normalizeSettings(null);
    }
  }

  async function saveSettings(settings) {
    if (!ext || !ext.storage || !ext.storage.local) {
      return;
    }
    await ext.storage.local.set({ [STORAGE_KEY]: normalizeSettings(settings) });
  }

  async function fetchActiveTabStats() {
    if (!ext || !ext.tabs) {
      return null;
    }
    try {
      const tabs = await ext.tabs.query({ active: true, currentWindow: true });
      if (!tabs || tabs.length === 0 || typeof tabs[0].id !== "number") {
        return null;
      }
      return await ext.tabs.sendMessage(tabs[0].id, { type: "getStats" });
    } catch (_err) {
      return null;
    }
  }

  function updateStatsDisplay(stats) {
    for (const criterion of CRITERIA) {
      const badge = countBadgeMap.get(criterion.id);
      if (!badge) continue;
      if (
        stats &&
        stats.matchedByCriterion &&
        typeof stats.matchedByCriterion[criterion.id] === "number"
      ) {
        badge.textContent = String(stats.matchedByCriterion[criterion.id]);
        badge.hidden = false;
      } else {
        badge.textContent = "";
        badge.hidden = true;
      }
    }

    if (!stats || typeof stats.total !== "number") {
      statusTextEl.textContent = "Open a Shopee search page to filter.";
      return;
    }

    if (stats.total === 0) {
      statusTextEl.textContent = "No product boxes detected on this page.";
      return;
    }

    statusTextEl.textContent = `Hidden ${stats.hidden} of ${stats.total} products`;
  }

  function renderCriteriaList() {
    const items = [];
    countBadgeMap.clear();

    for (const criterion of CRITERIA) {
      const li = document.createElement("li");
      li.className = "criteria-item";

      const label = document.createElement("label");
      label.className = "criteria-label";
      label.setAttribute("for", `criterion-${criterion.id}`);

      const left = document.createElement("span");
      left.className = "criteria-left";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "criteria-checkbox";
      checkbox.id = `criterion-${criterion.id}`;
      checkbox.checked = Boolean(currentSettings[criterion.id]);

      checkbox.addEventListener("change", async () => {
        currentSettings = normalizeSettings({
          ...currentSettings,
          [criterion.id]: checkbox.checked,
        });
        await saveSettings(currentSettings);
        const stats = await fetchActiveTabStats();
        updateStatsDisplay(stats);
      });

      const nameSpan = document.createElement("span");
      nameSpan.className = "criteria-name";
      nameSpan.textContent = criterion.label;

      const countBadge = document.createElement("span");
      countBadge.className = "criteria-count";
      countBadge.hidden = true;
      countBadgeMap.set(criterion.id, countBadge);

      left.appendChild(checkbox);
      left.appendChild(nameSpan);
      label.appendChild(left);
      label.appendChild(countBadge);
      li.appendChild(label);
      items.push(li);
    }

    criteriaListEl.replaceChildren(...items);
  }

  async function init() {
    currentSettings = await loadSettings();
    renderCriteriaList();
    const stats = await fetchActiveTabStats();
    updateStatsDisplay(stats);
  }

  init();
})();
