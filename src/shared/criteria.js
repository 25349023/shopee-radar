(function initShopeeRadarShared(root) {
  "use strict";

  const STORAGE_KEY = "criteriaSettings";

  /**
   * Supported filter criteria evaluated against Shopee product boxes.
   */
  const CRITERIA = Object.freeze([
    Object.freeze({
      id: "delivery_gt_7d",
      label: ">7天到",
      matchText: ">7天到",
      type: "delivery",
      defaultEnabled: true,
    }),
    Object.freeze({
      id: "location_luzhu",
      label: "桃園市蘆竹區",
      matchText: "桃園市蘆竹區",
      type: "location",
      defaultEnabled: true,
    }),
    Object.freeze({
      id: "location_mainland_china",
      label: "中國大陸",
      matchText: "中國大陸",
      type: "location",
      defaultEnabled: true,
    }),
  ]);

  /**
   * Build a clean settings object containing only known criteria IDs.
   *
   * @param {unknown} rawSettings - Untrusted object loaded from storage.
   * @returns {Record<string, boolean>} Validated boolean settings map.
   */
  function normalizeSettings(rawSettings) {
    const result = {};
    const source =
      rawSettings && typeof rawSettings === "object" ? rawSettings : {};

    for (const criterion of CRITERIA) {
      if (Object.prototype.hasOwnProperty.call(source, criterion.id)) {
        result[criterion.id] = Boolean(source[criterion.id]);
      } else {
        result[criterion.id] = criterion.defaultEnabled;
      }
    }
    return result;
  }

  /**
   * Return whether a product box element matches a given criterion label.
   *
   * @param {Element} itemEl - Product box element.
   * @param {typeof CRITERIA[number]} criterion - Criterion definition.
   * @returns {boolean} True when the product box displays the criterion label.
   */
  function itemMatchesCriterion(itemEl, criterion) {
    if (!itemEl || typeof itemEl.querySelectorAll !== "function") {
      return false;
    }

    if (criterion.type === "location") {
      const expectedAria = `location-${criterion.matchText}`;
      const a11yLabels = itemEl.querySelectorAll('[data-testid="a11y-label"]');
      for (const el of a11yLabels) {
        if (el.getAttribute("aria-label") === expectedAria) {
          return true;
        }
      }

      const locIcons = itemEl.querySelectorAll('img[alt="location-icon"]');
      for (const img of locIcons) {
        const container = img.parentElement;
        if (!container) continue;
        for (const span of container.querySelectorAll("span")) {
          if (span.textContent.trim() === criterion.matchText) {
            return true;
          }
        }
      }
    } else if (criterion.type === "delivery") {
      const edtIcons = itemEl.querySelectorAll('img[alt="EDT icon"]');
      for (const img of edtIcons) {
        const container = img.parentElement;
        if (!container) continue;
        for (const child of container.querySelectorAll("div, span")) {
          if (child.textContent.trim() === criterion.matchText) {
            return true;
          }
        }
      }
    }

    // Fallback for minor markup changes: check leaf metadata nodes outside titles.
    const leafCandidates = itemEl.querySelectorAll("div, span");
    for (const node of leafCandidates) {
      if (node.children.length === 0 && !node.closest(".line-clamp-2")) {
        if (node.textContent.trim() === criterion.matchText) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Evaluate which criteria match a product box element.
   * When settings is provided, only enabled criteria are checked.
   *
   * @param {Element} itemEl - Product box element.
   * @param {Record<string, boolean>} [settings] - Optional normalized settings map.
   * @returns {string[]} Matching criterion IDs.
   */
  function getMatchingCriteriaIds(itemEl, settings) {
    const matched = [];
    for (const criterion of CRITERIA) {
      if (
        (!settings || settings[criterion.id]) &&
        itemMatchesCriterion(itemEl, criterion)
      ) {
        matched.push(criterion.id);
      }
    }
    return matched;
  }

  root.ShopeeRadar = Object.freeze({
    STORAGE_KEY,
    CRITERIA,
    normalizeSettings,
    itemMatchesCriterion,
    getMatchingCriteriaIds,
  });
})(globalThis);
