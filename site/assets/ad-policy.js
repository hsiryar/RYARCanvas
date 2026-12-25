/* Ad eligibility policy for RYAR tools. Single source of truth, loaded before ads.js.
 * - RYAR Design Bench, RYAR Craft (Creator view) and RYAR Clipping: ads are ALWAYS on.
 *   There is no toggle or switch of any kind.
 * - RYAR Craft Receiver view (opened or shared card, ?c=...): ads are NEVER shown.
 * - Main RYAR Canvas pages and RYAR Commerce never load these ads.
 * Covered by scripts/test-ads.mjs. */
(function (root) {
  'use strict';

  const ALWAYS_ON_TOOLS = Object.freeze(['designbench', 'craft', 'clipping']);

  function shouldServeAds(context) {
    const tool = context && context.tool;
    if (ALWAYS_ON_TOOLS.indexOf(tool) === -1) return false;
    if (tool === 'craft') {
      const params = new URLSearchParams((context && context.search) || '');
      if (params.has('c')) return false;              // Receiver view: ad-free, cannot be overridden
      return context.hasCreatorMode === true;         // Creator view only
    }
    return true;
  }

  root.RYARAdPolicy = Object.freeze({ ALWAYS_ON_TOOLS, shouldServeAds });
})(typeof window !== 'undefined' ? window : globalThis);
