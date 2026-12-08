# Server

`server.py` serves `../web/static` and proxies `/api/v1/*` with the `DEMO_API_KEY` Bearer key added server-side.

Build from the use-case folder: `docker build -f server/Dockerfile -t id-document-demo .`
