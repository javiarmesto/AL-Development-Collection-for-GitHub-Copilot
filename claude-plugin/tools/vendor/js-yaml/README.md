# Vendored js-yaml

`js-yaml.min.js` is `dist/js-yaml.min.js` of [js-yaml](https://github.com/nodeca/js-yaml) 4.1.1, unmodified,
under the MIT license in `LICENSE`. SHA-256: `0de3dec92d20eab9e0b46a5d928cd45ec025d73e348ddf458dbfb01da00cb473`.

The plugin's Node tools load it through `../yaml.js` only when no installed `js-yaml` resolves, so a plugin
installed without `npm install` (Claude Code or Copilot CLI) can still read `aldc.yaml`. To update it, copy the
new `dist/js-yaml.min.js` and `LICENSE` from the npm package and update the version and hash here.
