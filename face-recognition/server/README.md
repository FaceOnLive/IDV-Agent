# Server

`server.py` serves `../web/static` and proxies `/api/v1/*` to the Identity API with the `DEMO_API_KEY` Bearer key added server-side. The proxy already forwards the `collections` routes if you extend the allow-list.

Build from the use-case folder: `docker build -f server/Dockerfile -t face-recognition-demo .`
