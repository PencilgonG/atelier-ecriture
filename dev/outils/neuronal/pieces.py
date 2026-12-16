"""16 000 morceaux de mots ; chaque mot du vocabulaire = 6 morceaux au plus (les mots courants n'en ont qu'un)."""
import numpy as np, json, math; from tokenizers import Tokenizer, models, trainers; from commun import *
L = [l.rstrip('\n').split('\t') for l in open(ICI + '/vocab.txt', encoding='utf8')]
def it():
    for w, k in L:
        for _ in range(max(1, min(400, int(math.sqrt(int(k)) / 4)))): yield w
t = Tokenizer(models.WordPiece(unk_token='[?]', max_input_chars_per_word=60)); t.train_from_iterator(it(), trainers.WordPieceTrainer(vocab_size=16000, special_tokens=['[0]', '[?]', '[M]'], continuing_subword_prefix='#', show_progress=False))
V = t.get_vocab(); S = np.zeros((len(L) + 1, 6), np.int16); n = np.zeros(7)
for i, (w, k) in enumerate(L):
    e = t.encode(w).ids[:6]; S[i + 1, :len(e)] = e; n[len(e)] += int(k)
np.save(ICI + '/pieces.npy', S); json.dump(sorted(V, key=V.get), open(ICI + '/pieces.json', 'w', encoding='utf8'), ensure_ascii=False)
print(len(V), 'morceaux ; part des mots du texte en 1, 2, 3… morceaux :', (n[1:] / n.sum() * 100).round(1))
