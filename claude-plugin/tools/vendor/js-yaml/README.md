# Vendored js-yaml

The plugin uses the unmodified `dist/js-yaml.min.js` from [js-yaml 4.3.3](https://www.npmjs.com/package/js-yaml/v/4.3.3)
under the MIT license in `LICENSE`. Its SHA-256 digest is
`51ab4b7f187cc9b410a061a2e28d5800cac6b43a69d4a5fa8f6ce6f02b2f83a1`.

The three clients load this copy through `../yaml.js` regardless of other installed packages.
On upgrade, verify the npm archive integrity, copy the distribution file and license,
update the dependency manifests and locks, refresh the digest here and in the surface test,
and regenerate package provenance.
