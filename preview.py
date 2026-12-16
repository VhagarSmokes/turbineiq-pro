"""Run the browser-only studio with the Python standard library."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
import webbrowser
import sys

def main():
    folder = Path(__file__).resolve().parent / 'public'
    for name in ('index.html','model.json'):
        if not (folder / name).is_file():
            sys.exit('Missing public/' + name + '. Extract the complete ZIP first.')
    handler = partial(SimpleHTTPRequestHandler, directory=str(folder))
    try:
        server = ThreadingHTTPServer(('127.0.0.1', 8080), handler)
    except OSError:
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    with server:
        url = 'http://127.0.0.1:%d/' % server.server_port
        print('TurbineIQ Pro | Dashboard only | Open', url, flush=True)
        print('Leave this terminal open. Press Ctrl+C to stop.', flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print('Preview stopped.')

if __name__ == '__main__':
    main()
