# Graba con la voz elegida (muestra 15: VoxCPM2 clonando la referencia) las respuestas que faltan, y escribe el índice que lee la página.
# Uso: python grabar.py respuestas.json carpeta-salida  (variables: VOZ_REF = audio de referencia, VOZ_REF_TEXTO = lo que dice; NUNCA en el repositorio)
# Solo graba lo que no existe: si los datos no cambiaron, no hace nada. Licencias: VoxCPM2 Apache-2.0.
import json, os, subprocess, sys, time, soundfile as sf
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
ref, ref_txt = os.environ["VOZ_REF"], os.environ["VOZ_REF_TEXTO"]
rs = sorted(json.load(open(src, encoding="utf-8")), key=lambda r: r["prioridad"]); lim = int(os.environ.get("LIMITE", "100000"))
ix_f = os.path.join(out, "indice.json"); ix = json.load(open(ix_f)) if os.path.exists(ix_f) else {"voz": os.environ.get("VOZ_NOMBRE", "15-bot-clon-voxcpm2"), "archivos": {}}
falta = [r for r in rs if r["clave"] not in ix["archivos"] or not os.path.exists(os.path.join(out, ix["archivos"][r["clave"]]))][:lim]
print(len(rs), "respuestas,", len(falta), "por grabar", flush=True)
if falta:
    from voxcpm import VoxCPM
    m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False); sr = getattr(m.tts_model, "sample_rate", 48000)
    for i, r in enumerate(falta):
        t = time.time(); w = m.generate(text=r["dice"], prompt_wav_path=ref, prompt_text=ref_txt, cfg_value=2.0, inference_timesteps=10)
        tmp = os.path.join(out, "_t.wav"); sf.write(tmp, w, sr); f = r["clave"] + ".m4a"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "24000", "-c:a", "aac", "-b:a", "64k", os.path.join(out, f)], check=True); os.remove(tmp)
        ix["archivos"][r["clave"]] = f; json.dump(ix, open(ix_f, "w"), ensure_ascii=False, indent=0)  # se guarda tras cada una: si se corta, sigue donde quedó
        print(f"{i + 1}/{len(falta)} {r['q'][:50]!r} {len(w) / sr:.1f} s en {time.time() - t:.0f} s", flush=True)
# Quita del índice lo que ya no dice nadie (los archivos viejos se pueden borrar después).
vivas = {r["clave"] for r in rs}; ix["archivos"] = {k: v for k, v in ix["archivos"].items() if k in vivas}; json.dump(ix, open(ix_f, "w"), ensure_ascii=False, indent=0)
