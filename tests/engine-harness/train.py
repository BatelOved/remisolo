# Trains the small note recogniser. python train.py <out weights .json> <minutes> <train prefixes...> -- <validation prefixes...>
# Every key is judged by the same weights: what is heard at its own overtones, between them, and at the keys around it.
import os, sys, json, time, numpy as np, torch
from torch import nn
torch.set_num_threads(2); torch.manual_seed(1)
GRID, NL = 385, 5
RATIOS = [1/3, 1/2, 2/3, 1, 3/2, 2, 5/2, 3, 4, 5, 6, 7, 8, 10, 12]
OFFS = [-4, -2, -1, 0, 1, 2, 4]
CTX = [-28, -24, -19, -16, -12, -9, -7, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 7, 9, 12, 16, 19, 24, 28]
H1, H2, H3 = 40, 20, 32
base = np.array([[(m - 23) * 4 + round(48 * np.log2(r)) + o for r in RATIOS for o in OFFS] for m in range(36, 97)])
idx = torch.tensor(np.where((base < 0) | (base >= GRID), GRID, base))
ctx = torch.tensor([[(n + c if 0 <= n + c < 61 else 61) for c in CTX] for n in range(61)])
centers = torch.arange(8) * 60 / 7
rbf = torch.exp(-((torch.arange(61)[:, None] - centers[None]) / 9.0) ** 2)

class Net(nn.Module):
    def __init__(s):
        super().__init__()
        s.a = nn.Linear(2 * idx.shape[1] + 8 + NL, H1); s.b = nn.Linear(H1, H2); s.c = nn.Linear(len(CTX) * H2, H3); s.d = nn.Linear(H3 + H2, 1)
    def forward(s, x, k):
        B = x.shape[0]
        x = nn.functional.pad(x.float() / 128, (0, 1))
        f = x[:, :, idx].permute(0, 2, 1, 3).reshape(B, 61, -1)
        f = torch.cat([f, rbf.expand(B, 61, 8), nn.functional.one_hot(k, NL).float()[:, None].expand(B, 61, NL)], 2)
        h = torch.relu(s.b(torch.relu(s.a(f))))
        g = nn.functional.pad(h, (0, 0, 0, 1))[:, ctx].reshape(B, 61, -1)
        return s.d(torch.cat([torch.relu(s.c(g)), h], 2))[..., 0]

def load(ps):
    X = np.concatenate([np.fromfile(p + '.x', np.uint8).reshape(-1, NL, 2, GRID) for p in ps]); Y = np.concatenate([np.fromfile(p + '.y', np.uint8).reshape(-1, NL, 61) for p in ps])
    return torch.tensor(X), torch.tensor(Y)
def report(net, X, Y, name):
    net.eval(); out = []
    with torch.no_grad():
        for k in range(NL):
            z = torch.cat([net(X[i:i+512, k], torch.full((len(X[i:i+512]),), k)) for i in range(0, len(X), 512)]); y = Y[:, k]
            p = z.sigmoid(); m = y != 2; hit = ((p > .5) & (y == 1)).sum().item(); fp = ((p > .5) & (y == 0)).sum().item(); n = (y == 1).sum().item()
            fp9 = ((p > .9) & (y == 0)).sum().item(); h9 = ((p > .9) & (y == 1)).sum().item()
            out.append(f'{hit/n:.3f}/{fp/n:.3f} ({h9/n:.3f}/{fp9/n:.3f})')
    print(name, 'recall/false per note at p>.5 (p>.9):', ' '.join(out), flush=True); net.train()
if __name__ == '__main__':
    sep = sys.argv.index('--'); mins = float(sys.argv[2]); X, Y = load(sys.argv[3:sep]); vals = [(p, *load([p])) for p in sys.argv[sep+1:]]
    net = Net()
    if os.environ.get('START'):
        w = json.load(open(os.environ['START']))['layers']; net.load_state_dict({k: torch.tensor(v) for k, v in w.items()})
    LR = float(os.environ.get('LR', 3e-3)); print('train', len(X), 'weights', sum(p.numel() for p in net.parameters()), flush=True)
    opt = torch.optim.AdamW(net.parameters(), 3e-3, weight_decay=1e-4); t0 = time.time(); last = t0; it = 0; run = 0
    while (el := (time.time() - t0) / 60) < mins:
        for g in opt.param_groups: g['lr'] = LR * min(1, it / 200) * (0.5 + 0.5 * np.cos(np.pi * el / mins)) + 1e-5
        i = torch.randint(len(X), (192,)); k = torch.randint(NL, (192,)); y = Y[i, k]
        z = net(X[i, k], k); w = (y != 2).float(); l = (nn.functional.binary_cross_entropy_with_logits(z, (y == 1).float(), reduction='none') * w).sum() / 192
        opt.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step(); it += 1; run = run * .99 + l.item() * .01
        if time.time() - last > 60: last = time.time(); print(f'{el:.1f} min it {it} loss {run:.3f}'); [report(net, vx[:1500], vy[:1500], n) for n, vx, vy in vals]
    [report(net, vx, vy, n) for n, vx, vy in vals]
    json.dump({'ratios': [round(48 * np.log2(r)) for r in RATIOS], 'offs': OFFS, 'ctx': CTX, 'layers': {n: p.detach().numpy().round(5).tolist() for n, p in net.named_parameters()}}, open(sys.argv[1], 'w'))
