#!/usr/bin/env python3
"""Reduce the Zenodo freshwater-fish workbook to species examples for map rivers."""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RIVER_LABELS = PROJECT_ROOT / "src/renderer/src/data/geography/physical/riverLabels.json"
OUTPUT = PROJECT_ROOT / "src/renderer/src/data/geography/physical/freshwaterFishByBasin.json"
NAMESPACE = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
SOURCE = {
    "title": "A global geospatial dataset of freshwater fish species at the drainage-basin scale",
    "creators": ["Ding, Liuyong"],
    "updatedThrough": "December 2024",
    "doi": "10.5281/zenodo.19511163",
    "license": "CC BY 4.0",
    "scope": "Freshwater fish recorded at drainage-basin scale; not a reach-specific species list.",
}


def normalize(value: str) -> str:
    decomposed = unicodedata.normalize("NFD", value.casefold())
    without_marks = "".join(char for char in decomposed if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]+", " ", without_marks).strip()


def read_species_by_basin(workbook_path: Path) -> tuple[dict[str, set[str]], dict[str, str]]:
    species_by_basin: dict[str, set[str]] = defaultdict(set)
    basin_names: dict[str, str] = {}
    with ZipFile(workbook_path) as workbook:
        shared_strings = ET.fromstring(workbook.read("xl/sharedStrings.xml"))
        strings = ["".join(item.itertext()) for item in shared_strings.findall("m:si", NAMESPACE)]
        sheet = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml"))
        for row in sheet.findall(".//m:row", NAMESPACE)[1:]:
            cells: dict[str, str] = {}
            for cell in row.findall("m:c", NAMESPACE):
                column = re.sub(r"[0-9]", "", cell.attrib["r"])
                value = cell.find("m:v", NAMESPACE)
                if value is None:
                    continue
                raw_value = value.text or ""
                cells[column] = strings[int(raw_value)] if cell.attrib.get("t") == "s" else raw_value

            scientific_name = cells.get("E", "").strip()
            for basin in cells.get("I", "").split(";"):
                basin = basin.strip()
                basin_key = normalize(basin)
                if scientific_name and basin_key:
                    species_by_basin[basin_key].add(scientific_name)
                    basin_names.setdefault(basin_key, basin)
    return species_by_basin, basin_names


def build_river_index(workbook_path: Path) -> dict[str, object]:
    species_by_basin, basin_names = read_species_by_basin(workbook_path)
    labels = json.loads(RIVER_LABELS.read_text(encoding="utf-8"))["features"]
    alias_to_basins: dict[str, set[str]] = defaultdict(set)

    for label in labels:
        for field in ("name", "nameEn", "nameEs"):
            alias = normalize(str(label.get(field, "")))
            if alias and alias in species_by_basin:
                alias_to_basins[alias].add(alias)

    river_entries = {}
    for alias, basin_keys in sorted(alias_to_basins.items()):
        if len(basin_keys) != 1:
            continue
        basin_key = next(iter(basin_keys))
        names = sorted(species_by_basin[basin_key], key=str.casefold)
        river_entries[alias] = {
            "basinName": basin_names[basin_key],
            "speciesCount": len(names),
            "scientificNames": names[:5],
        }

    return {"source": SOURCE, "rivers": river_entries}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path, help="Path to cas_freshwater_202412.xlsx")
    args = parser.parse_args()
    index = build_river_index(args.workbook)
    OUTPUT.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(index['rivers'])} river-name matches to {OUTPUT}")


if __name__ == "__main__":
    main()
