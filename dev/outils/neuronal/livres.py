"""Texte entier des 40 livres du contrôle, pour les retirer de l'apprentissage. N'affiche que des nombres."""
import bz2, re, html, json, time
t0 = time.time(); L = set(json.load(open('controle-livres.json', encoding='utf8'))); T = []; buf = []; ok = dans = False; n = 0
for l in bz2.BZ2File('../frwikisource-latest-pages-articles.xml.bz2'):
    if b'<title>' in l: titre = html.unescape(l.decode('utf8', 'ignore').split('>')[1].split('<')[0])
    if b'<page>' in l: buf = []; ok = dans = False
    elif b'<ns>104</ns>' in l: ok = any(titre.startswith(('Page:' + html.unescape(b) + '/', 'Page :' + html.unescape(b) + '/')) for b in L)
    elif ok and (b'<text ' in l or dans):
        dans = True; buf.append(l)
        if b'</text>' in l: dans = ok = False; n += 1; T.append(html.unescape(re.sub(r"\{\{[^{}|]*\||\}\}|<[^>]+>|'{2,}", ' ', html.unescape(b''.join(buf).decode('utf8', 'ignore')))).replace("'", '’'))
json.dump([{'paragraphes': T}], open('controle-entier.json', 'w', encoding='utf8'), ensure_ascii=False); print(n, 'pages de', len(L), 'livres,', round(time.time() - t0), 's')
