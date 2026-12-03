'use strict';
/**
 * Pic-to-LP limits, in a module of their own so anything can read them
 * (the photo collector, and the menu's "send up to N photos") without
 * pulling in the collector — which would close a require cycle through
 * completion-handler -> menu.service.
 */
module.exports = Object.freeze({
  /** Pages collected for one lesson plan; the next photo ends collection. */
  MAX_PIC_LP_PAGES: 5,
});
