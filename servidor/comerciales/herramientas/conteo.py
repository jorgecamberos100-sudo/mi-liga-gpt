# Convierte los videos de conteo (10 al 1) en clips sueltos por número para el noticiero. Para agregar otra familia: añadir sus renglones a FAMILIAS y correrlo.
# uso: conteo.py carpeta_con_los_cuadros carpeta_de_salida [familia] [número]     (los cuadros van en carpeta/<origen>/001.png…)
# El número va a su tamaño original (sin estirar); lo que falta a los lados se completa con el mismo fondo, desenfocado y oscuro.
import sys, json, struct, base64, subprocess, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
# número: (origen, primer cuadro, último, centro y alto del número en el cuadro original)
FAMILIAS = {
    "d": {10: ("l2", 1, 33, 650, 620), 9: ("l2", 44, 84, 645, 690), 8: ("l2", 119, 148, 645, 660), 7: ("l2", 149, 163, 642, 660), 6: ("l2", 176, 216, 640, 700), 5: ("l1", 1, 31, 650, 675), 4: ("l1", 45, 76, 605, 780), 3: ("l1", 116, 136, 626, 770), 2: ("l1", 161, 187, 627, 700), 1: ("l1", 188, 222, 622, 885)},
    "e": {10: ("c4", 14, 50, 600, 750), 9: ("c4", 88, 126, 575, 760), 8: ("c4", 146, 169, 630, 720), 7: ("c4", 176, 188, 620, 700), 6: ("c4", 194, 218, 640, 760), 5: ("c3", 12, 46, 617, 870), 4: ("c3", 77, 103, 590, 850), 3: ("c3", 111, 146, 615, 870), 2: ("c3", 160, 177, 610, 800), 1: ("c3", 183, 222, 630, 820)},
}
par = lambda v: int(round(v / 16)) * 16
def cuadro(f, cy, W, H):
    I = np.asarray(Image.open(f).convert("RGB")).astype("f4"); h, w = I.shape[:2]; y = int(min(max(0, cy - H / 2), h - H)); I = I[y:y + H]; p = (W - w) // 2
    if p <= 0: return I[:, -p:-p + W]
    E = np.pad(I, ((0, 0), (p, p), (0, 0)), "reflect"); B = np.stack([G(E[::4, ::4, k], 11) for k in range(3)], 2); B = np.asarray(Image.fromarray(B.clip(0, 255).astype("u1")).resize((W, H), Image.BICUBIC)).astype("f4")
    d = np.abs(np.arange(W) - W / 2 + .5) - w / 2; a = np.clip((d + 46) / 46, 0, 1); a = (a * a * (3 - 2 * a))[None, :, None]; o = (1 - .45 * np.clip(d / p, 0, 1))[None, :, None]; return E * (1 - a) + B * a * o
def codifica(C, crf=21, fps=24, g=12):
    H, W = C[0].shape[:2]; b = subprocess.run(["ffmpeg", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "veryslow", "-profile:v", "high", "-crf", str(crf), "-bf", "0", "-refs", "4", "-g", str(g), "-keyint_min", str(g), "-sc_threshold", "0", "-threads", "2", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-x264-params", "aud=1:slices=1", "-f", "h264", "-"], input=b"".join(c.clip(0, 255).round().astype("u1").tobytes() for c in C), capture_output=True, check=True).stdout
    N = []; i = b.find(b"\0\0\1")
    while i >= 0: j = b.find(b"\0\0\1", i + 3); n = b[i + 3: j if j >= 0 else None]; N.append(n.rstrip(b"\0") if j >= 0 else n); i = j
    sps = next(n for n in N if n[0] & 31 == 7); pps = next(n for n in N if n[0] & 31 == 8); D = b"\1" + sps[1:4] + b"\xff\xe1" + struct.pack(">H", len(sps)) + sps + b"\1" + struct.pack(">H", len(pps)) + pps + (b"\xfd\xf8\xf8\0" if sps[1] in (100, 110, 122) else b"")
    F = []; K = []
    for n in N:
        t = n[0] & 31
        if t == 9: F.append(b"")
        elif t in (1, 5):
            F[-1] += struct.pack(">I", len(n)) + n
            if t == 5: K.append(len(F) - 1)
    return W, H, F, K, "avc1." + sps[1:4].hex(), base64.b64encode(D).decode()
if __name__ == "__main__":
    A, O = sys.argv[1:3]; uno = sys.argv[3:]; I = {}
    for f, L in FAMILIAS.items():
        if uno and f != uno[0]: continue
        for n, (c, a, z, cy, alto) in L.items():
            if len(uno) > 1 and int(uno[1]) != n: continue
            H = par(max(660, alto * 1.12)); W = par(H * 1.2); C = [cuadro(f"{A}/{c}/{i:03d}.png", cy, W, H) for i in range(a, z + 1)]; w, h, F, K, cod, D = codifica(C)
            j = json.dumps(dict(w=w, h=h, e=[0, len(F)], v=2, fps=24, ew=w, eh=h, codec=cod, desc=D, k=K, n=[len(x) for x in F])).encode(); open(f"{O}/{f}{n}.bin", "wb").write(struct.pack("<I", len(j)) + j + b"".join(F)); print(f"{f}{n}", f"{w}x{h}", len(F), K, cod, round(sum(map(len, F)) / 1e6, 2), "MB", flush=True)
