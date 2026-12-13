import sys, json, soundfile as sf
from kokoro_onnx import Kokoro
LINES = {
 "l1": "Here is a web page, the way a person sees it.",
 "l2": "An AI agent reads the same facts in a fifth of the text.",
 "l3": "Every button becomes an action an agent can call.",
 "l4": "With its cost, its undo window, and whether a person has to say yes.",
 "l5": "A H T M L checks those rules before anything risky runs.",
 "l6": "Risky actions: zero of thirty six with A H T M L. Twenty three of thirty six with no rules.",
 "l7": "Make your site ready for AI agents.",
}
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
out = {}
for n, t in LINES.items():
    s, sr = k.create(t, voice=sys.argv[1], speed=1.0, lang="en-us")
    sf.write(f"{n}.wav", s, sr); out[n] = len(s)/sr; print(n, out[n])
json.dump(out, open("durations.json","w"))
