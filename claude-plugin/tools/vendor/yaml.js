'use strict';
// A host or parent checkout can have an older js-yaml. Use the exact build
// covered by the plugin provenance check for all project and plan files.
function loadYaml() {
  return require('./js-yaml/js-yaml.min.js');
}

module.exports = { loadYaml };
