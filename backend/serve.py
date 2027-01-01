"""Production entry point: one server for the built frontend and the API.

    uvicorn backend.serve:site

The browser calls /api, exactly as it does through the Vite dev server.
"""
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles

from backend.main import app as api

DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


class Frontend(StaticFiles):
    """Built assets have a content hash in their name, so browsers can keep them; pages are rechecked."""

    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        hashed = path.replace("\\", "/").startswith("assets/") and response.status_code == 200
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if hashed else "no-cache"
        return response


site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
site.add_middleware(GZipMiddleware, minimum_size=1000)
site.mount("/api", api)
site.mount("/", Frontend(directory=DIST, html=True))
