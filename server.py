"""Optional local Gemini integration. No third-party packages or keys in frontend."""
import argparse, json, os, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

def configured():
    return bool(os.environ.get("GEMINI_API_KEY") and re.fullmatch(r"[A-Za-z0-9._-]+", os.environ.get("GEMINI_MODEL","")))

def review_gemini(prompt, opener=urlopen):
    if not configured():
        raise ValueError("Set GEMINI_API_KEY and GEMINI_MODEL in your local environment.")
    key, model = os.environ["GEMINI_API_KEY"], os.environ["GEMINI_MODEL"]
    req = Request("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",
                  data=json.dumps({"contents":[{"parts":[{"text":prompt}]}]}).encode(),
                  headers={"Content-Type":"application/json","x-goog-api-key":key})
    try:
        with opener(req, timeout=40) as resp:
            data=json.load(resp)
        result="".join(p.get("text","") for p in data["candidates"][0]["content"]["parts"] if not p.get("thought"))
        if not result.strip(): raise RuntimeError("Model returned no review.")
        return result
    except HTTPError as exc:
        raise RuntimeError(f"Gemini returned HTTP {exc.code}. Check your key, model and quota.") from None
    except (URLError, TimeoutError):
        raise RuntimeError("Gemini could not be reached.") from None
    except (KeyError, IndexError, TypeError, ValueError):
        raise RuntimeError("Unexpected Gemini response.") from None

class Handler(SimpleHTTPRequestHandler):
    def json_response(self, code, data):
        body=json.dumps(data).encode()
        self.send_response(code);self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body)
    def do_GET(self):
        if self.path=="/api/status":return self.json_response(200,{"configured":configured()})
        return super().do_GET()
    def do_POST(self):
        if self.path!="/api/review":return self.json_response(404,{"error":"Unknown route."})
        # Only accept same-origin browser requests on this loopback server.
        host=self.headers.get("Host","")
        origin=self.headers.get("Origin","")
        if not re.fullmatch(r"(?:127\.0\.0\.1|localhost):\d+",host) or origin!=f"http://{host}" or self.headers.get_content_type()!="application/json":
            return self.json_response(403,{"error":"Same-origin local requests only."})
        try:
            length=int(self.headers.get("Content-Length","0"))
            if not 0<length<=200000:raise ValueError("Review request size invalid.")
            text=json.loads(self.rfile.read(length)).get("prompt")
            if not isinstance(text,str) or not text.strip():raise ValueError("Enter code to review.")
            answer=review_gemini(text)
            self.json_response(200,{"answer":answer})
        except (ValueError,RuntimeError,AttributeError) as exc:self.json_response(400,{"error":str(exc)})

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--port",type=int,default=8765);args=p.parse_args()
    root=Path(__file__).resolve().parent/"dist"
    server=ThreadingHTTPServer(("127.0.0.1",args.port),partial(Handler,directory=str(root)))
    print(f"DevLens local demo: http://127.0.0.1:{args.port}")
    server.serve_forever()
