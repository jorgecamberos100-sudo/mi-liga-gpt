# Deja parejas las seis instrumentales de los comerciales: ecualización, nivel constante de principio a fin y limitador. No cambia su duración ni sus cortes (data/estudio/musica.json sigue sirviendo).
# uso: mezcla-musica.py carpeta_con_las_originales carpeta_de_salida      (lee y deja comercial-1..6.m4a; imprime las medidas de antes y después)
import sys, subprocess, json, numpy as np
from scipy import signal as S
from scipy.ndimage import gaussian_filter1d as G, maximum_filter1d as MX
SR = 48000; A, O = sys.argv[1:3]
lee = lambda f: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, "f4").reshape(-1, 2).astype(float)
K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]); K2 = ([1, -2, 1], [1, -1.99004745483398, .99007225036621])
def pot(x): y = S.lfilter(*K2, S.lfilter(*K1, x, axis=0), axis=0); return (y ** 2).sum(1)
def lufs(x):
    p = pot(x); h = SR // 10; P = p[: len(p) // h * h].reshape(-1, h).mean(1); M = np.convolve(P, np.ones(4) / 4, "valid"); l = lambda v: -.691 + 10 * np.log10(np.maximum(v, 1e-12)); g = M[l(M) > -70]; t = l(g.mean()) - 10; return l(g[l(g) > t].mean())
PA = 480  # las curvas de volumen se calculan cada centésima y luego se estiran
def sube(v, n): return np.interp(np.arange(n) / PA, np.arange(len(v)), v)
def corto(x, w=1.0): p = pot(x); q = p[: len(p) // PA * PA].reshape(-1, PA).mean(1); return -.691 + 10 * np.log10(np.maximum(1e-9, G(q, w * 100 / 2.5)))  # volumen percibido, suavizado
def pico(f, db, q):  # campana (RBJ)
    a = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); return [1 + al * a, -2 * np.cos(w), 1 - al * a], [1 + al / a, -2 * np.cos(w), 1 - al / a]
def repisa(f, db):  # agudos
    a = 10 ** (db / 40); w = 2 * np.pi * f / SR; c = np.cos(w); al = np.sin(w) / 2 * np.sqrt(2); r = 2 * np.sqrt(a) * al; return [a * ((a + 1) + (a - 1) * c + r), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - r)], [(a + 1) - (a - 1) * c + r, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - r]
BANDAS = [(70, 1), (160, 1), (320, 1.1), (700, 1), (1500, 1), (3000, 1), (6000, 1)]
def tono(x):  # energía por banda, contra el total
    f, p = S.welch(x.mean(1), SR, nperseg=8192); t = p[(f > 40) & (f < 12000)].sum(); return np.array([10 * np.log10(p[(f > c / 1.45) & (f < c * 1.45)].sum() / t) for c, _ in BANDAS])
def limita(x, techo=.84):
    v = np.abs(x).max(1); r = np.minimum(1, techo / np.maximum(1e-9, MX(v, 480))); k = len(r) // 48; q = r[: k * 48].reshape(-1, 48).min(1); s = np.exp(-1 / 80); z = q.copy()
    for i in range(1, k): z[i] = min(q[i], z[i - 1] + (1 - z[i - 1]) * (1 - s))  # suelta despacio, para que no bombee
    return x * np.minimum(r, np.interp(np.arange(len(r)) / 48, np.arange(k) + .5, G(z, 2)))[:, None]
X = {i: lee(f"{A}/comercial-{i}.m4a") for i in range(1, 7)}; T = {i: tono(x) for i, x in X.items()}; meta = np.mean(list(T.values()), 0); R = {}
for i, x in X.items():
    y = S.sosfilt(S.butter(2, 32 / (SR / 2), "high", output="sos"), x, axis=0)
    for (c, q), d in zip(BANDAS, np.clip((meta - T[i]) * .6, -3.5, 3.5)): y = S.lfilter(*pico(c, d, q), y, axis=0)  # las seis con el mismo equilibrio
    for c, d, q in ((280, -1.5, 1), (2300, -2, .8)): y = S.lfilter(*pico(c, d, q), y, axis=0)  # menos lodo, y espacio para la voz
    y = S.lfilter(*repisa(9000, 1.2), y, axis=0); y *= 10 ** ((-16 - lufs(y)) / 20)
    for w, k, lo, hi in ((2.2, .75, -7, 8), (.45, .5, -4, 4)):  # primero lo lento (partes flojas y fuertes), luego lo rápido
        L = corto(y, w); g = np.clip((-16 - L) * k, lo, hi); g[L < -38] = 0; n = len(g); fin = int(n - 160); u = np.where(L > -30)[0][-1]; fin = min(fin, max(0, u - 60)); g[fin:] = np.minimum(g[fin:], g[fin]); y = y * 10 ** (sube(G(g, w * 25), len(y)) / 20)[:, None]
    for _ in range(3): y = limita(y * 10 ** ((-14 - lufs(y)) / 20))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", f"{O}/comercial-{i}.m4a"], input=y.astype("f4").tobytes(), check=True)
    z = lee(f"{O}/comercial-{i}.m4a"); e = lambda q: (lambda L: [round(float(v), 1) for v in (np.percentile(L, 10), np.percentile(L, 90), np.ptp([np.percentile(L, 10), np.percentile(L, 90)]))])(corto(q[int(.5 * SR): int(len(q) - 2 * SR)], 1.0))
    R[i] = {"dura": [round(len(x) / SR, 2), round(len(z) / SR, 2)], "lufs": [round(lufs(x), 1), round(lufs(z), 1)], "vaiven_dB": [e(x)[2], e(z)[2]], "pico": [round(float(np.abs(x).max()), 2), round(float(np.abs(z).max()), 2)], "tono_fuera": [round(float(np.abs(T[i] - meta).max()), 1), round(float(np.abs(tono(z) - meta).max()), 1)]}; print(i, json.dumps(R[i]), flush=True)
