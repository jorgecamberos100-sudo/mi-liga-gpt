# Una imagen pequeña de un solo color, para las pruebas que suben fotos.
import base64, struct, zlib

def png(rgb, n=40):
    raw = b"".join(b"\0" + bytes(rgb) * n for _ in range(n)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return {"name": "foto.png", "mimeType": "image/png", "buffer": b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")}
