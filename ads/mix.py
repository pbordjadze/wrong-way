# The sound of one ad: the game, turned down while someone is speaking, and the voice. Written at TikTok's usual loudness.
import json, sys, numpy as np, soundfile as sf, subprocess
d = sys.argv[1]; p = json.load(open(f'{d}/plan.json')); SR = 48000; n = int(p['dur'] * SR)
g = np.fromfile(f'{d}/game.f32', dtype='<f4').reshape(-1, 2)[:n] * p['game']; g = np.pad(g, ((0, n - len(g)), (0, 0)))
v = np.zeros((n, 2), 'f4'); duck = np.ones(n, 'f4')
for l in p['voice']:
    a, sr = sf.read(l['file'], dtype='f4'); a = a if a.ndim == 1 else a[:, 0]
    a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a).astype('f4') * (0.2 / max(1e-4, np.sqrt(np.mean(a[np.abs(a) > .01] ** 2)))) * l.get('vol', 1)
    i = int(l['t'] * SR); a = a[:max(0, n - i)]
    if 'stop' in l: a = a[:max(1, int((l['stop'] - l['t']) * SR))]
    pan = l.get('pan', 0); v[i:i + len(a), 0] += a * min(1, 1 - pan); v[i:i + len(a), 1] += a * min(1, 1 + pan); duck[max(0, i - 2400):i + len(a) + 2400] = l.get('duck', .3)
k = np.exp(-1 / (SR * .05)); b = np.convolve(duck, np.ones(4800) / 4800, 'same')
for t0, t1, vol in p['cues']: # [from, to, volume]: the game's level over a stretch
    b[int(t0 * SR):int(t1 * SR)] *= vol
m = g * b[:, None] + v; f = int(.012 * SR); m[:f] *= np.linspace(0, 1, f)[:, None]; m[-f * 6:] *= np.linspace(1, 0, f * 6)[:, None]
sf.write(f'{d}/raw.wav', m, SR, subtype='FLOAT')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{d}/raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', str(SR), f'{d}/mix.wav'], check=True)
