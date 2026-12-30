# Any run of frames that's nearly black: a shot that hadn't been drawn yet. python3 ads/dark.py dist/ads/*.mp4
import sys, subprocess, numpy as np
for f in sys.argv[1:]:
    v = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-vf', 'fps=30,scale=54:96:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, 96 * 54)
    print(f, [round(i / 30, 2) for i in np.where(np.percentile(v, 95, axis=1) < 26)[0]][:20])
