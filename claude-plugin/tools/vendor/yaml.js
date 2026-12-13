'use strict';
// 6.0.16: the YAML reader of the plugin's Node tools (aldc.yaml, plans). The plugin ships no node_modules, so a
// clean install found no js-yaml and `index-state.js status` stopped with "YAML reader unavailable" before it read
// the mode (Copilot CLI rehearsal, 12 Dec 2026). An installed js-yaml is used when one resolves from `paths`;
// otherwise the vendored copy below (js-yaml 4.1.1, MIT, unmodified dist/js-yaml.min.js; see js-yaml/README.md).
const path = require('path');

/** js-yaml: the first copy that resolves from `paths`, else the one shipped with the plugin. */
function loadYaml(paths = []) {
  try { return require(require.resolve('js-yaml', { paths })); }
  catch { return require(path.join(__dirname, 'js-yaml', 'js-yaml.min.js')); }
}

module.exports = { loadYaml };
