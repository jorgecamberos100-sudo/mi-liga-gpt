# Voz del locutor para cada escena del guion. Gratis, sin internet una vez bajado el modelo, sin tarjeta de video (solo más lento).
# Motor: VoxCPM2 (Apache-2.0). Siempre la misma voz: se toma voz-referencia.wav, una voz que el mismo VoxCPM2 creó con una descripción
# («hombre joven mexicano, locutor de radio deportivo, voz grave, potente y con energía»); no es la voz de ninguna persona real.
# Luego se baja el tono (rubberband, conservando el timbre) para que suene grave.
# Uso: python voz.py guion.json carpeta_salida [tono=0.75]
import json, os, subprocess, sys
from voxcpm import VoxCPM
import soundfile as sf
g = json.load(open(sys.argv[1])); out = sys.argv[2]; tono = float(sys.argv[3]) if len(sys.argv) > 3 else 0.75
os.makedirs(out, exist_ok=True)
ref = os.path.join(os.path.dirname(os.path.abspath(__file__)), "voz-referencia.wav")
m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False); sr = getattr(m.tts_model, "sample_rate", 48000)
for e in g["escenas"]:
    crudo = os.path.join(out, e["id"] + "-crudo.wav"); fin = os.path.join(out, e["id"] + ".wav")
    w = m.generate(text=e["voz"], reference_wav_path=ref, cfg_value=2.0, inference_timesteps=10)
    sf.write(crudo, w, sr)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", crudo, "-af", f"rubberband=pitch={tono}:formant=preserved,loudnorm=I=-16:TP=-1.5", "-ar", "48000", fin], check=True)
    os.remove(crudo); print(e["id"], flush=True)
