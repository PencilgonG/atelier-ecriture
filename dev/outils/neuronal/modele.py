import torch, torch.nn as nn, torch.nn.functional as F
NC = 19
class Bloc(nn.Module):
    def __init__(s, d, t, ff):
        super().__init__(); s.t = t; s.n1 = nn.LayerNorm(d); s.n2 = nn.LayerNorm(d); s.qkv = nn.Linear(d, 3 * d); s.o = nn.Linear(d, d); s.a = nn.Linear(d, ff); s.b = nn.Linear(ff, d)
    def forward(s, x, masque):
        B, L, D = x.shape; q, k, v = s.qkv(s.n1(x)).view(B, L, 3, s.t, D // s.t).permute(2, 0, 3, 1, 4).unbind(0)
        x = x + s.o(F.scaled_dot_product_attention(q, k, v, attn_mask=masque).transpose(1, 2).reshape(B, L, D)); return x + s.b(F.gelu(s.a(s.n2(x)), approximate='tanh'))
class Modele(nn.Module):
    """un vecteur par mot : somme de ses morceaux (selon leur rang), de ses traits grammaticaux et de sa majuscule"""
    def __init__(s, d=320, couches=6, t=8, ff=1280, morceaux=16000, longueur=160, traits=32):
        super().__init__(); s.e = nn.Embedding(morceaux, d, padding_idx=0); s.rang = nn.Parameter(torch.ones(6, d)); s.tr = nn.Linear(traits, d, bias=False); s.maj = nn.Embedding(4, d); s.pos = nn.Embedding(longueur, d); s.n0 = nn.LayerNorm(d)
        s.blocs = nn.ModuleList(Bloc(d, t, ff) for _ in range(couches)); s.n = nn.LayerNorm(d); s.sortie = nn.Linear(d, NC)
        for m in s.modules():
            if isinstance(m, (nn.Linear, nn.Embedding)): nn.init.normal_(m.weight, 0, .02)
        for b in s.blocs: nn.init.normal_(b.o.weight, 0, .02 / (2 * couches) ** .5); nn.init.normal_(b.b.weight, 0, .02 / (2 * couches) ** .5)
    def forward(s, morc, traits, maj, plein):
        L = morc.shape[1]; x = (s.e(morc) * s.rang).sum(2) + s.tr(traits) + s.maj(maj) + s.pos.weight[:L]; x = s.n0(x); m = plein[:, None, None, :]
        for b in s.blocs: x = b(x, m)
        return s.sortie(s.n(x))
TAILLES = {'S': dict(d=320, couches=6, t=8, ff=1280), 'M': dict(d=512, couches=10, t=8, ff=2048), 'L': dict(d=704, couches=12, t=11, ff=2816)}
