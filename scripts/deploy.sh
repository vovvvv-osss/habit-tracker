#!/bin/sh
# Собирает приложение и публикует содержимое dist/ в ветку gh-pages (GitHub Pages).
set -e
cd "$(dirname "$0")/.."
ORIGIN=$(git remote get-url origin)
npm run build
touch dist/.nojekyll
TMP=$(mktemp -d)
cp -R dist/. "$TMP"
cd "$TMP"
git init -q -b gh-pages
git add -A
git commit -q -m "Публикация $(date -u +%Y-%m-%dT%H:%MZ)"
git push -f "$ORIGIN" gh-pages
rm -rf "$TMP"
echo "✓ Опубликовано: https://vovvvv-osss.github.io/habit-tracker/"
