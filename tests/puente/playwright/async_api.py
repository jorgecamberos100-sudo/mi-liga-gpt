"""Imita lo que tests/e2e usa de Playwright. Cada paso se hace en el navegador que tenga abierto /puente (ver ../LEEME.md)."""
import base64, json, mimetypes, os, tempfile, asyncio, urllib.request
PUENTE = os.environ.get("PUENTE", "http://localhost:8765")
class Error(Exception): pass
class TimeoutError(Error): pass

def paso(pg, op, **d):
    d.update(op=op, dialogo=getattr(pg, "dialog_text", "") if pg else ""); d.setdefault("ms", 15000)
    r = urllib.request.Request(PUENTE + "/pb/paso", data=json.dumps(d).encode(), method="POST")
    r = json.loads(urllib.request.urlopen(r, timeout=90).read())
    if pg:
        for t in r.get("errores", []): pg._avisa(t)
    if r.get("error"): raise TimeoutError(f"{op}: {r['error']}")
    return r

class _Msg:
    type = "error"
    def __init__(self, t): self.text = t

class Locator:
    def __init__(self, pg, sel): self.pg, self.sel = pg, sel
    def locator(self, s, has_text=None): return Locator(self.pg, self.sel + [{"s": s, "has": has_text}])
    def filter(self, has_text=None): return Locator(self.pg, self.sel[:-1] + [{**self.sel[-1], "has": has_text}])
    def nth(self, i): return Locator(self.pg, self.sel + [{"nth": i}])
    @property
    def first(self): return self.nth(0)
    @property
    def last(self): return self.nth(-1)
    def _p(self, op, **d):
        t = d.pop("timeout", None)
        if t is not None: d["ms"] = t
        return paso(self.pg, op, sel=self.sel, **d)["v"]
    async def click(self, **k): self._p("toca", **k)
    async def fill(self, v, **k): self._p("llena", v=v, **k)
    async def check(self, **k): self._p("marca", v=True, **k)
    async def uncheck(self, **k): self._p("marca", v=False, **k)
    async def select_option(self, value=None, label=None, index=None, **k): self._p("elige", v=value, label=label, index=index, **k)
    async def set_input_files(self, fs, **k):
        fs = fs if isinstance(fs, list) else [fs]; l = []
        for f in fs:
            if isinstance(f, dict): l.append({"n": f["name"], "t": f["mimeType"], "b": base64.b64encode(f["buffer"]).decode()})
            else: l.append({"n": os.path.basename(str(f)), "t": mimetypes.guess_type(str(f))[0] or "", "b": base64.b64encode(open(f, "rb").read()).decode()})
        self._p("archivos", fs=l, **k)
    async def wait_for(self, state="visible", **k): self._p("espera", estado=state, **k)
    async def count(self): return self._p("cuenta")
    async def all(self): return [self.nth(i) for i in range(await self.count())]
    async def all_inner_texts(self): return self._p("textos")
    async def inner_text(self, **k): return self._p("lee", que="innerText", **k)
    async def text_content(self, **k): return self._p("lee", que="textContent", **k)
    async def inner_html(self, **k): return self._p("lee", que="innerHTML", **k)
    async def input_value(self, **k): return self._p("lee", que="value", **k)
    async def is_checked(self, **k): return self._p("lee", que="checked", **k)
    async def is_visible(self, **k): return bool(self._p("cuenta")) and self._p("lee", que="visible", **k)
    async def evaluate(self, x, arg=None): return self._p("evaluaEn", x=x, a=arg)
    async def get_attribute(self, n, **k): return self._p("lee", que="attr", v=n, **k)

class _Bajada:
    def __init__(self, r): self.suggested_filename = r["n"]; self._b = base64.b64decode(r["b"])
    async def path(self):
        f = os.path.join(tempfile.mkdtemp(), "baja"); open(f, "wb").write(self._b); return f
class _Espera:
    def __init__(self, pg): self.pg = pg
    async def __aenter__(self): return self
    async def __aexit__(self, t, *a):
        if t is None: self.v = _Bajada(paso(self.pg, "baja")["v"])
    @property
    def value(self):
        async def f(): return self.v
        return f()

class Page:
    def __init__(self, viewport): self._on = {}; self.dialog_text = ""; v = viewport or {"width": 1280, "height": 720}; paso(self, "nueva", w=v["width"], h=v["height"])
    def set_default_timeout(self, ms): pass
    def on(self, ev, f): self._on.setdefault(ev, []).append(f)
    def _avisa(self, t): [f(_Msg(t)) for f in self._on.get("console", [])]
    @property
    def url(self): return paso(self, "cuenta", sel=[])["url"].replace("https://", "http://", 1)
    def locator(self, s, has_text=None): return Locator(self, [{"s": s, "has": has_text}])
    def _l(self, s): return self.locator(s)
    def _u(self, u): return u.split("localhost:8765", 1)[1] if "localhost:8765" in u else u
    async def goto(self, u, **k): paso(self, "ir", url=self._u(u))
    async def reload(self, **k): paso(self, "recarga")
    async def wait_for_timeout(self, ms): await asyncio.sleep(ms / 1000)
    async def wait_for_selector(self, s, state="visible", **k): await self._l(s).wait_for(state=state, **k)
    async def wait_for_function(self, x, arg=None, timeout=15000, **k): paso(self, "funcion", x=x, a=arg, ms=timeout)
    async def evaluate(self, x, arg=None): return paso(self, "evalua", x=x, a=arg)["v"]
    async def content(self): return paso(self, "html")["v"]
    async def set_viewport_size(self, v): paso(self, "tam", w=v["width"], h=v["height"])
    def expect_download(self, **k): return _Espera(self)
for _n in ("click", "fill", "check", "uncheck", "select_option", "set_input_files", "inner_text", "text_content", "inner_html", "input_value", "get_attribute", "is_visible", "is_checked"):
    def _h(n):
        async def f(self, s, *a, **k): return await getattr(self._l(s), n)(*a, **k)
        return f
    setattr(Page, _n, _h(_n))

class _Br:
    async def new_page(self, viewport=None, **k): return Page(viewport)
    async def new_context(self, **k): return self
    async def close(self): pass
class _Pw:
    class chromium:
        @staticmethod
        async def launch(**k): return _Br()
    async def stop(self): pass
class _Ini:
    async def start(self): return _Pw()
    async def __aenter__(self): return _Pw()
    async def __aexit__(self, *a): pass
def async_playwright(): return _Ini()
