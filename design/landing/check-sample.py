"""Check the landing page sample: every quoted sentence must appear word for
word in the sample contract on the same page, every flag needs a quote, and
every check listed as "nothing flagged" must really be absent from the sample.

Run: python3 -I design/landing/check-sample.py
Exits 1 and names the failing quote if any check fails.
"""
import sys
from html.parser import HTMLParser
from pathlib import Path


# Words that would mean a "nothing flagged" check should have caught something.
CLEAR_CHECK_WORDS = {
    "non-compete": ["compete", "competitor", "exclusiv", "solicit"],
    "change-terms": ["amend", "vary", "modify", "change this agreement", "change these terms", "update these terms"],
    "arbitration": ["arbitrat", "class action", "group claim", "collective"],
    "renewal": ["renew", "cancellation fee", "termination fee", "exit fee", "early termination"],
}


class Collect(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []          # one entry per open element: (tag, kind)
        self.clauses, self.quotes, self.flags, self.clear = [], [], [], []
        self.buf = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "data-check" in a:
            self.clear.append(a["data-check"])
        cls = (a.get("class") or "").split()
        kind = None
        if "data-clause" in a:
            kind = "clause"
        elif tag == "p" and "text" in cls and self._inside("clause"):
            kind = "clause-text"
        elif tag == "blockquote" and "quote" in cls:
            kind = "quote"
        elif tag == "li" and "flag" in cls:
            kind = "flag"
            self.flags.append({"id": a.get("id"), "quotes": 0})
        self.stack.append((tag, kind))
        if kind in ("clause-text", "quote"):
            self.buf = []

    def handle_endtag(self, tag):
        while self.stack:
            t, kind = self.stack.pop()
            if kind == "clause-text":
                self.clauses.append("".join(self.buf).strip())
                self.buf = None
            elif kind == "quote":
                self.quotes.append("".join(self.buf).strip())
                if self._inside("flag"):
                    self.flags[-1]["quotes"] += 1
                self.buf = None
            if t == tag:
                break

    def handle_data(self, data):
        if self.buf is not None:
            self.buf.append(data)

    def _inside(self, kind):
        return any(k == kind for _, k in self.stack)


def main():
    page = Path(__file__).with_name("index.html").read_text(encoding="utf-8")
    c = Collect()
    c.feed(page)
    contract = "\n".join(c.clauses)
    failures = []
    if not c.clauses:
        failures.append("no contract clauses found")
    if not c.flags:
        failures.append("no flags found")
    for f in c.flags:
        if f["quotes"] == 0:
            failures.append(f"flag {f['id']} has no quoted sentence")
    for q in c.quotes:
        if q not in contract:
            failures.append(f"quote not found word for word in the contract: {q!r}")
    lowered = contract.lower()
    for check in c.clear:
        words = CLEAR_CHECK_WORDS.get(check)
        if words is None:
            failures.append(f"listed check {check!r} has no word list in this script")
            continue
        for w in words:
            if w in lowered:
                failures.append(f"check {check!r} is listed as nothing flagged, but the sample contains {w!r}")
    for msg in failures:
        print("FAIL:", msg)
    print(f"{len(c.clauses)} clauses, {len(c.flags)} flags, {len(c.quotes)} quotes, {len(c.clear)} clear checks checked")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
