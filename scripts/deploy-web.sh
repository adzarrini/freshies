#!/bin/bash
# Build the web app and publish it to GitHub Pages (the gh-pages branch),
# served at https://adzarrini.github.io/freshies/.
set -euo pipefail
cd "$(dirname "$0")/.."

OUT=$(mktemp -d)
EXPO_BASE_URL=/freshies npx expo export --platform web --output-dir "$OUT/site"
# Single-page app: GitHub Pages serves 404.html for deep links like /freshies/resort/vail.
cp "$OUT/site/index.html" "$OUT/site/404.html"
# Keep Jekyll from hiding the _expo folder.
touch "$OUT/site/.nojekyll"

REV=$(git rev-parse --short HEAD)
cd "$OUT/site"
git init -q -b gh-pages
git add -A
git -c user.name="Allee Zarrini" -c user.email="23103693+adzarrini@users.noreply.github.com" \
  commit -q -m "Deploy web build of $REV"
git push -q -f https://github.com/adzarrini/freshies.git gh-pages
echo "Deployed $REV to https://adzarrini.github.io/freshies/"
