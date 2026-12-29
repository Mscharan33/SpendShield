#!/usr/bin/env bash
# Builds the web demo into dist/ in a form that hosts like Vercel serve correctly.
# Hosts skip any folder named node_modules, which is where Expo puts the icon fonts,
# so the folder is renamed and the bundle is pointed at the new name.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
npx expo export --platform web --output-dir dist
# mv can be refused on Windows right after an export, so copy and delete instead.
cp -r dist/assets/node_modules dist/assets/vendor
rm -rf dist/assets/node_modules
grep -rl "assets/node_modules/" dist --include=*.js --include=*.html --include=*.json | xargs sed -i 's#assets/node_modules/#assets/vendor/#g'
# Single-page app: send unknown pages to index.html, but never answer a missing file with HTML.
printf '{\n  "rewrites": [{ "source": "/((?!assets/|_expo/).*)", "destination": "/index.html" }]\n}\n' > dist/vercel.json
echo "Web build ready in dist/"
