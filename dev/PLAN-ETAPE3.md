# Étape 3 : modèle neuronal local (plan, rien n'est lancé)

Tous les temps et gains ci-dessous sont des estimations. La première heure de travail sert à mesurer la vitesse réelle de la carte et à les corriger.

## Rôle
Le modèle lit la phrase entière et propose, pour chaque mot, « juste » ou une correction. Les règles et l'analyseur valident. Une alerte n'est certaine que si les deux sont d'accord ; sinon « À vérifier », ou rien.

## Architecture
- Transformeur **encodeur** (il lit, il n'écrit pas de texte) : il ne peut donc rien inventer.
- Entrée : morceaux de mots (vocabulaire de 16 000) et étiquettes du dictionnaire de Grammalecte.
- Sortie par mot : garder, ou changer genre, nombre, personne, temps, infinitif/participe/imparfait, ou homophone de la même famille. Le mot corrigé est fabriqué par le dictionnaire.
- Phrase précédente et suivante en entrée, pour « elle » et « ils ».

| Taille | Paramètres | Couches × largeur | Fichier (8 bits) | Entraînement estimé |
|---|---|---|---|---|
| S | 10 millions | 6 × 320 | environ 10 Mo | 10 à 15 h |
| M | 30 millions | 10 × 512 | environ 30 Mo | 25 à 40 h |
| L | 60 millions | 12 × 704 | environ 60 Mo | 50 à 80 h |

Hypothèse : environ 90 000 (S), 35 000 (M) et 17 000 (L) morceaux de mots par seconde en précision mixte ; corpus d'environ 750 millions de morceaux ; 5 passages. Les trois tiennent dans 8 Go. Entraînement par tranches, avec reprise possible : on peut l'arrêter le jour et le relancer la nuit.

## Données
- Déjà sur le disque, aucun téléchargement de texte : Wikisource (2,3 Go) et Wikipédia (0,7 Go), environ 540 millions de mots.
- Fautes glissées : accords, -é/-er/-ait, homophones, accents, pronominaux, temps ; une à trois par paragraphe, et au moins la moitié des phrases laissées justes pour apprendre à se taire.
- Poids plus fort aux récits et dialogues. Sont exclus : les romans des tests, le lot de travail et le nouveau lot de contrôle.
- Licence des poids : CC BY-SA, comme le modèle actuel.

## Étapes et arrêts
1. Nouveau lot de contrôle : romans jamais vus, dont seuls les chiffres sont affichés.
2. Préparation des données et mesure de vitesse.
3. Taille S, puis banc. **Arrêt** si le gain sur le contrôle est inférieur à 1 point.
4. Taille M, puis L seulement si la précédente progresse encore.
5. Réduction à 8 bits, calcul dans le navigateur (WebAssembly, carte graphique si disponible), vitesse mesurée sur un livre entier.
6. Réglage « le modèle propose, les règles valident », banc complet, puis publication.

À installer pour l'entraînement, sur cet ordinateur seulement : PyTorch (environ 3 Go).

## Vitesse dans l'app
La lecture d'un livre de 100 000 mots prend aujourd'hui environ 15 s. Avec le modèle, ordre de grandeur sur un seul cœur : 3 min (S), 9 min (M), 18 min (L), en arrière-plan et une seule fois, car chaque paragraphe déjà vu est gardé. Plusieurs cœurs ou la carte graphique réduisent ces temps. C'est probablement la vitesse, et non la qualité, qui limitera la taille. Frappe : seul le paragraphe modifié est relu. Sur iPhone et iPad, rien n'est téléchargé ni chargé.

## Gain attendu sur le contrôle
| Catégorie | Aujourd'hui (étape 2) | Espéré |
|---|---|---|
| Sujet-verbe | 87 % | 93 à 96 % |
| Participe passé | 76 % | 86 à 91 % |
| Adjectif | 80 % | 88 à 92 % |
| -er / -é | 87 % | 93 à 96 % |
| Total | 91 % | 94 à 96 % |

## Risques
- Plus de détections, mais aussi plus de fausses alertes : d'où la double validation.
- Les fautes glissées ne ressemblent pas tout à fait à de vraies fautes : d'où l'examen à l'aveugle externe.
- Certains participes dépendent du genre d'un personnage (« Suzanne s'était approchée ») : c'est l'étape 4 qui les réglera.

## Mesures réelles du 16/12/2026 (taille S, 12,6 millions de paramètres)
- Entraînement sur la RTX 5060 : 300 000 à 315 000 mots par seconde, 3,1 Go de mémoire graphique, soit environ 2 h 30 pour 5 passages (2,75 milliards de mots).
- Pause (fichier `PAUSE`) et reprise vérifiées ; sauvegarde toutes les 10 minutes.
- Relecture dans Chrome, 8 bits (13 Mo, plus 15 Mo de moteur de calcul) : 35 s pour 100 000 mots sur un cœur, 12 s avec trois assistants, 3 s sur la carte graphique ; 20 ms pour un paragraphe de 64 mots.
- Corpus : 529 millions de mots, sans les romans des tests ni les 40 livres du contrôle (retirés en entier).
- Essai de 7 minutes (5 % du programme) : environ 70 % des accords sujet-verbe repérés sans seuil de prudence, participes 37 %. Trop de fausses alertes à ce stade.
- Scripts : `dev/outils/neuronal/` ; données et poids hors dépôt.

## Résultat de la taille S (16/12/2026, 2,75 milliards de mots lus)
Validation croisée (`neurone()` dans `gl-worker.js`), avis du modèle calculés d'avance (`AVIS=avis.json`) : **pas encore branché dans l'app**.

| | Publié | Règles revues | Règles + modèle S |
|---|---|---|---|
| Contrôle à l'aveugle, fautes vues | 90,83 % | 90,80 % | **92,60 %** |
| 1re correction juste | 98,57 % | 98,76 % | **98,91 %** |
| Alertes sur textes publiés (hors graphies anciennes) | 216 (sans mise à part) | 146 | **129** |
| Ambiguës annoncées (contrôle) | 27/821 | 26/821 | 26/821 |

Règle d'arrêt (gain d'au moins 1 point) : franchie. Les fautes glissées du banc ressemblent à celles de l'entraînement : le gain réel doit être confirmé par un examen externe.
Reste à faire : exécution dans le navigateur (assistant séparé, jamais sur iPhone/iPad), premier passage en arrière-plan, puis paragraphes modifiés seulement.
