"""Exercise the synchronous Firecrawl client with a loopback server. All results are synthetic."""

import json
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from importlib.metadata import version

from firecrawl import Firecrawl
from firecrawl.v2.types import PaginationConfig

if not __debug__ or version("firecrawl-py") != "4.63.0":
    raise RuntimeError("Run with assertions enabled and firecrawl-py 4.63.0")


def fixture_id(n):
    return f"00000000-0000-4000-8000-{n:012}"


mon, check = fixture_id(1), fixture_id(2)
path = f"/v2/monitor/{mon}/checks/{check}"
at = "2026-12-01T12:00:00Z"
meta = dict(
    id=check,
    monitorId=mon,
    billingStatus="confirmed",
    status="completed",
    summary=dict(totalPages=26, new=1, same=25, removed=0, changed=0, error=0),
    trigger="scheduled",
    createdAt=at,
    updatedAt=at,
)
rows = [
    dict(
        id=fixture_id(i + 10),
        targetId=fixture_id(3),
        url=f"https://example.org/notice-{i}",
        createdAt=at,
        status=s,
        metadata=dict(searchStatus="alert" if i == 25 else "already_seen"),
    )
    for i, s in enumerate(["same"] * 25 + ["new"])
]


class Reply(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        q = urllib.parse.parse_qs(url.query)
        skip = int(q.get("skip", [0])[0])
        valid = url.path == path and q.get("limit", ["25"]) == ["25"] and skip in (0, 25)
        code = 400 if not valid else (503 if failure == skip else 200)
        requests.append(dict(skip=skip, status=code))
        if code == 200:
            body = dict(
                success=True,
                data=dict(**meta, pages=rows[skip : skip + 25]),
                next=None if skip else origin + path + "?skip=25&limit=25",
            )
        else:
            body = dict(success=False, error="Unavailable")
        raw = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


def single(skip):
    return sdk.get_monitor_check(
        mon, check, limit=25, skip=skip, pagination_config=PaginationConfig(auto_paginate=False)
    )


with HTTPServer(("127.0.0.1", 0), Reply) as server:
    origin = "http://127.0.0.1:" + str(server.server_port)
    sdk = Firecrawl(api_key="offline", api_url=origin, timeout=2)
    thread = threading.Thread(
        target=server.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True
    )
    thread.start()
    try:
        for mode in ("default", "explicit"):
            for failure in (None, 0, 25):
                requests = []
                try:
                    if mode == "default":
                        result = sdk.get_monitor_check(mon, check)
                        pages = result.pages
                    else:
                        before = single(0)
                        assert before.next == origin + path + "?skip=25&limit=25"
                        result = single(25)
                        pages = before.pages + result.pages
                    assert result.summary.total_pages == 26 and result.summary.new == 1
                    out = dict(
                        status=result.status,
                        next=result.next,
                        count=len(pages),
                        expected=result.summary.total_pages,
                        new=result.summary.new,
                        alerts=sum(p.metadata.get("searchStatus") == "alert" for p in pages),
                    )
                except AssertionError:
                    raise
                except Exception as err:
                    if failure is None:
                        raise
                    assert requests and requests[-1]["status"] == 503, type(err)
                    out = "error"
                assert requests and all(r["status"] != 400 for r in requests)
                expected_statuses = (
                    [503] if failure == 0 else [200, 503 if failure == 25 else 200]
                )
                assert [r["status"] for r in requests] == expected_statuses
                if failure is None:
                    assert out == dict(
                        status="completed", next=None, expected=26, new=1, count=26, alerts=1
                    )
                elif failure == 0 or mode == "explicit":
                    assert out == "error"
                else:
                    assert out == dict(
                        status="completed", next=None, expected=26, new=1, count=25, alerts=0
                    )
                print(
                    json.dumps(
                        dict(mode=mode, failure=failure, requests=requests, out=out),
                        separators=(",", ":"),
                    ),
                    flush=True,
                )
    finally:
        server.shutdown()
        thread.join()
