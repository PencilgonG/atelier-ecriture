"""Lance tous les tests d'une seule commande, depuis n'importe quel dossier :

    python dev/tests/run-all.py              tous les tests
    python dev/tests/run-all.py synonymes    seulement ceux dont le nom contient « synonymes »

Il faut Python 3, Node.js et Google Chrome. Au premier lancement, Playwright est installé dans
dev/.venv (ignoré par git). Le site de la racine est servi sur un port libre : pense à lancer
« bash dev/build.sh » avant, sinon c'est l'ancienne version qui est testée.
"""
import functools, http.server, os, pathlib, subprocess, sys, threading, time, venv

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
VENV = ICI.parent / '.venv'
PY = VENV / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')

TESTS = [  # (fichier, arguments)
    ('run.js', []),
    ('perf.js', []),
    ('longlivre.js', []),
    ('familles.js', []),
    ('fausses.js', ['--bref']),
    ('naturelles.js', []),
    ('retours.js', []),
    ('correction/banc.js', ['--bref']),
    ('coherence.js', []),
    ('parite.py', []),
    ('correction.py', []),
    ('categories.py', []),
    ('coherence.py', []),
    ('doutes.py', []),
    ('relire.py', []),
    ('relecture_guidee.py', []),
    ('relecture_liste.py', []),
    ('copie.py', []),
    ('demenage.py', []),
    ('navigation.py', []),
    ('design.py', []),
    ('accueil.py', []),
    ('manuscrit.py', []),
    ('relecture.py', []),
    ('telephone.py', []),
    ('inconnus.py', []),
    ('studio-calc.js', []),
    ('studio.py', []),
    ('synonymes.py', []),
    ('s1.py', []),
    ('s3.py', []),
    ('s4.py', []),
    ('v3h.py', []),
    ('tour.py', []),
    ('sync_test.py', []),
    ('neurone.py', []),
    ('off.py', []),
]
DELAI = 600  # secondes par test (le modèle moyen relit un livre entier en 4 à 5 minutes)


class Discret(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def prepare():
    if not PY.exists():
        print('Premier lancement : création de dev/.venv…', flush=True)
        venv.create(VENV, with_pip=True)
    if subprocess.run([PY, '-c', 'import playwright, pypdfium2'], stderr=subprocess.DEVNULL).returncode:
        print('Installation de Playwright et du lecteur de PDF…', flush=True)
        subprocess.run([PY, '-m', 'pip', 'install', '-q', '--disable-pip-version-check', 'playwright', 'pypdfium2'], check=True)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    choix = [t for t in TESTS if not sys.argv[1:] or any(a in t[0] for a in sys.argv[1:])]
    if not choix:
        sys.exit('Aucun test ne correspond. Disponibles : ' + ', '.join(t[0] for t in TESTS))
    prepare()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Discret, directory=str(RACINE)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    env = dict(os.environ, PYTHONUTF8='1', ATELIER_URL=f'http://localhost:{srv.server_port}/')
    bilan = []
    for nom, args in choix:
        print(f'\n=== {nom}', flush=True)
        t0 = time.time()
        cmd = ['node' if nom.endswith('.js') else str(PY), str(ICI / nom), *args]
        try:
            ok = subprocess.run(cmd, cwd=ICI, env=env, timeout=DELAI).returncode == 0
        except subprocess.TimeoutExpired:
            print(f'  ÉCHEC trop long (plus de {DELAI} s)')
            ok = False
        except FileNotFoundError:
            print(f'  ÉCHEC programme introuvable : {cmd[0]}')
            ok = False
        bilan.append((nom, ok, time.time() - t0))
    print('\n=== Bilan')
    for nom, ok, d in bilan:
        print(f"  {'ok    ' if ok else 'ÉCHEC '} {nom} ({d:.0f} s)")
    rates = sum(not ok for _, ok, _ in bilan)
    print(f'{len(bilan) - rates} test(s) sur {len(bilan)} réussis.')
    sys.exit(1 if rates else 0)


main()
