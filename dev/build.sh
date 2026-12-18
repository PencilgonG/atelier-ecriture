#!/bin/sh
cd "$(dirname "$0")"
mkdir -p dist
OUT="dist/Atelier écriture.html"
{ cat src/head.html; cat src/fonts.css; cat src/style.css; echo '</style></head><body>';
  echo '<div id="app"></div><div id="toasts" aria-live="polite"></div><div id="tip" class="hidden" role="tooltip"></div><div id="print-root"></div>';
  echo '<script>'; cat src/util.js; echo; cat src/store.js; echo '</script>';
  echo '<script id="nlp-src">'; cat src/nlp.js; echo '</script>';
  echo '<script>'; for f in glossary gl courants coherence export sync ui-ms ui-views relire project tour demenage route main demo; do cat src/$f.js; echo; done; echo '</script></body></html>'; } > "$OUT"
node -e "
const fs=require('fs');const h=fs.readFileSync(process.argv[1],'utf8');
const parts=[...h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).filter(s=>s.trim());
try{new Function(parts.join('\n;\n'));console.log('syntaxe OK',h.length,'octets')}catch(e){console.log('ERREUR',e.message)}" "$OUT"

# --- site / application web ---
V=$(date +%Y%m%d%H%M)
SITE=..
sed "s/__APPV__/$V/" "$OUT" > $SITE/index.html
cp src/regles.js $SITE/regles.js
cp src/contexte.js $SITE/contexte.js
cp src/analyse.js $SITE/analyse.js
cp src/neurone.js $SITE/neurone.js
cat src/studio-calc.js src/studio.js > $SITE/studio.js
cp src/studio.css $SITE/studio.css
FONTS=$(cd $SITE && ls fonts/*.woff2 | sed "s/.*/'&'/" | paste -sd, -)
sed -e "s/__VERSION__/$V/" -e "s|__FONTS__|$FONTS|" src/sw.js > $SITE/sw.js
echo "site prêt : version $V"
