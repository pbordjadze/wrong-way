# The spoken lines, made with Kokoro (an open text-to-speech model, Apache 2.0). Run again after changing a line:
#   python3 ads/voice.py /path/to/kokoro-v1.0.onnx /path/to/voices-v1.0.bin
# (both from github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0; pip install kokoro-onnx soundfile)
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
LINES = json.load(open(os.path.join(os.path.dirname(__file__), 'voice/lines.json')))
k = Kokoro(sys.argv[1], sys.argv[2])
for id, (voice, speed, text) in LINES.items():
    f = os.path.join(os.path.dirname(__file__), 'voice', id + '.wav')
    a, sr = k.create(text, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
    on = np.where(np.abs(a) > .01)[0]; a = a[max(0, on[0] - 240):on[-1] + 1200]
    sf.write(f, a, sr); print(f'{id:12} {len(a) / sr:.2f}s  {text}')
