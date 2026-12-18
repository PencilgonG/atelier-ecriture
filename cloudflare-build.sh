#!/bin/sh
# Cloudflare Pages : ne publie que le site, jamais dev/ (tests, banc, examens), ni .git, ni fichiers de travail.
# Réglages du projet Cloudflare → Commande de build : sh cloudflare-build.sh   ·   Dossier de sortie : _site
# GitHub Pages continue de servir la racine du dépôt : ce script ne change rien pour lui.
set -e
cd "$(dirname "$0")"
OUT=_site
mkdir -p "$OUT"
for f in index.html sw.js manifest.webmanifest gl-worker.js regles.js contexte.js analyse.js neurone.js studio.js studio.css _headers; do cp "$f" "$OUT/"; done
for d in icons fonts grammalecte vendor; do cp -R "$d" "$OUT/"; done
mkdir -p "$OUT/data"
for f in data/*; do case "$f" in data/neurone-1.onnx) ;; *) cp "$f" "$OUT/data/";; esac; done   # neurone-1 : remplacé, gardé seulement pour l'ancienne adresse
# garde-fous : aucun fichier de plus de 25 Mo (limite de Cloudflare Pages), rien de dev/
GROS=$(find "$OUT" -type f -size +24M)
if [ -n "$GROS" ]; then echo "Fichier trop gros pour Cloudflare Pages (25 Mo au plus) : $GROS"; exit 1; fi
if [ -e "$OUT/dev" ] || [ -e "$OUT/.git" ]; then echo "dev/ ou .git ne doivent pas être publiés"; exit 1; fi
echo "site prêt dans $OUT : $(find "$OUT" -type f | wc -l) fichiers"
