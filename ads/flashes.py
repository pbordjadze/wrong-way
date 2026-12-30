# Flashing that could hurt someone: the most general flashes in any one second of a video (three is the usual limit, WCAG 2.3.1).
# A flash is a pair of opposite changes of 10% or more of full brightness, over a quarter of the picture.
#   python3 ads/flashes.py dist/ads/*.mp4
import sys, subprocess, numpy as np
W, H, F = 54, 96, 30
for f in sys.argv[1:]:
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-vf', f'fps={F},scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(-1, H * W, 3) / 255
    L = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]
    ext, way, turns = L[0].copy(), np.zeros(H * W), []   # each cell: the last extreme, and which way it was going
    for i, x in enumerate(L):
        d = x - ext; big = (np.abs(d) >= .1) & (np.minimum(x, ext) < .8); new = big & (np.sign(d) != way)
        for s in (1, -1):
            if (new & (np.sign(d) == s)).mean() >= .25: turns.append(i / F)
        on = big | (np.sign(d) == way); ext[on] = x[on]; way[big] = np.sign(d)[big]
    worst = max([sum(t <= u < t + 1 for u in turns) for t in turns] or [0]) / 2
    print(f'{f}: {worst} flashes in the worst second' + ('  TOO MANY' if worst > 3 else ''), [round(t, 2) for t in turns][:40])
