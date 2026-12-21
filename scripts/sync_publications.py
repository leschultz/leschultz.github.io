#!/usr/bin/env python3
"""Sync publication metadata and static HTML from a local CV checkout."""

import argparse
import json
from pathlib import Path
import re
import runpy

from render_publications import ROOT, render_outputs


def complete_export(exporter, source):
    """Include the CV's @misc records skipped by its paper-only exporter."""
    cv = runpy.run_path(str(exporter))
    data = cv["export"](source)
    ns = cv["NS"]
    for entry in cv["parse_bibliography"](source):
        if entry.attrib["entrytype"] != "misc":
            continue

        def field(name):
            return cv["plain"](entry.find(f"b:{name}", ns))

        title = entry.find("b:title", ns)
        title.text = re.sub(r"\\textsubscript\{(\d+)\}", lambda m: m[1].translate(
            str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")), title.text)
        authors = []
        for name in entry.findall("b:names[@type='author']/b:name", ns):
            given, prefix, family, suffix = [
                cv["plain"](name.find(f"b:namepart[@type='{part}']", ns))
                for part in ("given", "prefix", "family", "suffix")]
            display = " ".join(filter(None, (given, prefix, family)))
            authors.append({"name": display + (f", {suffix}" if suffix else ""),
                            "is_owner": family == "Schultz" and given.startswith("L")})
        venue, doi, note = field("howpublished"), field("doi"), field("note")
        if venue.startswith("ECS Meeting Abstracts"):
            category, status = "abstract", "Conference abstract"
        elif venue.startswith(("Figshare", "Zenodo", "Materials Data Facility")):
            category, status = "resources", "Research resource"
        elif note in {"Poster", "Conference presentation"} or "Symposium" in venue:
            category, status = "presentations", note or "Presentation"
        else:
            raise ValueError(f"Unclassified CV record: {entry.attrib['id']}")
        data["publications"].append({
            "id": entry.attrib["id"], "category": category, "authors": authors,
            "title": field("title").replace("``", "“").replace("''", "”"),
            "year": int(field("date")[:4]), "venue": venue, "status": status,
            "note": field("location"), "doi": doi,
            "url": f"https://doi.org/{doi}" if doi else field("url"),
            "volume": "", "issue": "", "pages": "", "article_number": "",
        })
    data["publications"].sort(key=lambda p: -p["year"])
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cv", type=Path, default=ROOT.parent / "curriculum_vitae", help="CV repository path")
    parser.add_argument("--check", action="store_true", help="Check consistency with the CV without writing files")
    args = parser.parse_args()
    cv = args.cv.resolve()
    exporter = cv / "scripts/export_publications.py"
    if not exporter.is_file():
        parser.exit(1, f"CV exporter not found at {exporter}. Supply --cv /path/to/curriculum_vitae\n")
    try:
        data = complete_export(exporter, cv / "sections/refs.bib")
        bibliography = (cv / "sections/refs.bib").read_bytes()
        # Validate and render everything before changing the checked-in snapshot.
        outputs = {path: text.encode("utf-8") for path, text in render_outputs(data, bibliography).items()}
        outputs[ROOT / "data/publications.json"] = (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        outputs[ROOT / "files/publications.bib"] = bibliography
        stale = [str(path.relative_to(ROOT)) for path, content in outputs.items()
                 if not path.exists() or path.read_bytes() != content]
        if args.check and stale:
            parser.exit(1, f"Website differs from the CV: {', '.join(stale)}\nRun scripts/sync_publications.py\n")
        if not args.check:
            for path, content in outputs.items():
                path.write_bytes(content)
    except (ValueError, OSError, KeyError, RuntimeError) as error:
        parser.exit(1, f"{error}\n")
    print(f"{'Verified' if args.check else 'Synced'} {len(data['publications'])} publications from {cv}.")


if __name__ == "__main__":
    main()
