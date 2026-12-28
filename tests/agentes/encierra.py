"""Encierra el celular simulado: solo puede abrir la página de prueba, su base y las piezas y letras que usa. Nada de Facebook, WhatsApp ni otro sitio real.
El programa original solo sabe bloquear una lista; aquí se voltea: se bloquea todo menos lo permitido. Si el programa cambió y no se puede encerrar, se detiene."""
import sys
from pathlib import Path
DEJA = ["localhost", "127.0.0.1", "eaivmmefssnnesulbtcv.supabase.co", "cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"]
f = Path(sys.argv[1]); t = f.read_text(); viejo = "    if not host:\n        return False\n    return any("
if t.count(viejo) != 1: raise SystemExit("No se pudo encerrar el navegador: no se corre")
f.write_text(t.replace(viejo, f"    if not host:\n        return False\n    return host not in {DEJA!r}\n    return any("))
