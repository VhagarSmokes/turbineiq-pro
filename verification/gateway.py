"""Check documentation routes and optional API authentication with a temporary database."""
import os, secrets, sys, tempfile
from pathlib import Path
from fastapi.testclient import TestClient
sys.path.insert(0,str(Path.cwd()))
with tempfile.TemporaryDirectory() as folder:
    os.environ["TURBINEIQ_API_KEY"] = secrets.token_hex(32)
    os.environ["DATABASE_URL"] = "sqlite:///" + Path(folder,"audit.sqlite3").as_posix()
    from app import app
    with TestClient(app, base_url="http://localhost") as c:
        assert c.get('/health').status_code == 200
        assert c.get('/runs').status_code == 401
        assert c.get('/runs', headers={'x-api-key':'invalid'}).status_code == 401
        c.headers.update({'x-api-key':os.environ["TURBINEIQ_API_KEY"]})
        assert c.get('/runs').json() == []
        for url,word in [('/docs','SwaggerUIBundle'),('/redoc','redoc'),('/docs/oauth2-redirect','swaggerUIRedirectOauth2')]:
            reply = c.get(url)
            assert reply.status_code == 200 and word in reply.text,(url,reply.status_code)
        print('API-key rejection and acceptance plus documentation HTML passed')
