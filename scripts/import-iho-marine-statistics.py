#!/usr/bin/env python3
"""Import Marine Regions' IHO 2010 shapefile statistics into World Atlas."""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path
from zipfile import ZipFile


PROJECT_ROOT = Path(__file__).resolve().parents[1]
MARINE_LABELS = PROJECT_ROOT / "src/renderer/src/data/geography/marineLabels.json"
OUTPUT = PROJECT_ROOT / "src/renderer/src/data/geography/physical/ihoMarineStatistics.json"
DBF_NAME = "World_Seas_Stats.dbf"
SOURCE = {
    "title": "Statistics on Marbound and IHO (IHO results - 2010)",
    "publisher": "Flanders Marine Institute (Marine Regions)",
    "citation": "Costello, Cheung & De Hauwere (2010), Environmental Science & Technology, DOI 10.1021/es1012752",
    "url": "https://www.marineregions.org/downloads.php",
    "method": "Global bathymetry at 1 arc-minute resolution",
    "recordCount": 101,
    "units": {"Area_2D": "m2", "Area_3D": "m2", "Volume": "m3"},
}

# The dataset and Natural Earth occasionally spell the same named area differently.
LABEL_TO_SOURCE_NAME = {
    "sea of japan": "japan sea",
    "east china sea": "eastern china sea",
    "molucca sea": "molukka sea",
    "halmahera sea": "halamahera sea",
}


def normalize(value: str) -> str:
    decomposed = unicodedata.normalize("NFD", value.casefold())
    without_marks = "".join(char for char in decomposed if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]+", " ", without_marks).strip()


def read_dbf(data: bytes) -> list[dict[str, str]]:
    if len(data) < 33:
        raise ValueError("DBF file is truncated")
    record_count = int.from_bytes(data[4:8], "little")
    header_length = int.from_bytes(data[8:10], "little")
    record_length = int.from_bytes(data[10:12], "little")
    fields: list[tuple[str, int]] = []
    for offset in range(32, header_length - 1, 32):
        descriptor = data[offset : offset + 32]
        raw_name = descriptor[:11].split(b"\0", 1)[0]
        if not raw_name:
            break
        fields.append((raw_name.decode("ascii"), descriptor[16]))
    if not fields or header_length + record_count * record_length > len(data):
        raise ValueError("DBF header or record table is invalid")

    records: list[dict[str, str]] = []
    for index in range(record_count):
        offset = header_length + index * record_length
        raw_record = data[offset : offset + record_length]
        if raw_record[:1] == b"*":
            continue
        cursor = 1
        record: dict[str, str] = {}
        for field_name, field_length in fields:
            record[field_name] = raw_record[cursor : cursor + field_length].decode("cp1252").strip()
            cursor += field_length
        records.append(record)
    return records


def build_dataset(archive_path: Path) -> dict[str, object]:
    with ZipFile(archive_path) as archive:
        dbf_names = [name for name in archive.namelist() if Path(name).name == DBF_NAME]
        if len(dbf_names) != 1:
            raise ValueError(f"Expected one {DBF_NAME} in the archive; found {len(dbf_names)}")
        source_records = read_dbf(archive.read(dbf_names[0]))

    required_fields = {"NAME", "ID", "Area_2D", "Area_3D", "Volume"}
    if not source_records or not required_fields.issubset(source_records[0]):
        raise ValueError("The DBF file does not contain the expected IHO statistics fields")

    records = []
    for record in source_records:
        records.append(
            {
                "name": record["NAME"],
                "id": record["ID"],
                "area2dM2": float(record["Area_2D"]),
                "area3dM2": float(record["Area_3D"]),
                "volumeM3": float(record["Volume"]),
            }
        )

    labels = json.loads(MARINE_LABELS.read_text(encoding="utf-8"))
    source_by_name = {normalize(record["name"]): record["name"] for record in records}
    source_names_by_french_label: dict[str, set[str]] = {}
    for label in labels:
        label_name = normalize(label.get("name", ""))
        source_name = source_by_name.get(label_name)
        if source_name is None:
            source_name = source_by_name.get(LABEL_TO_SOURCE_NAME.get(label_name, ""))
        if source_name:
            source_names_by_french_label.setdefault(normalize(label["nameFr"]), set()).add(source_name)
    # A localized label shared by multiple polygons (e.g. north/south Atlantic)
    # represents the combined ocean, so do not assign one half's statistics to it.
    matched_names_fr = {
        french_name: next(iter(source_names))
        for french_name, source_names in source_names_by_french_label.items()
        if len(source_names) == 1
    }

    if len(records) != SOURCE["recordCount"]:
        raise ValueError(f"Expected {SOURCE['recordCount']} records; found {len(records)}")

    return {"source": SOURCE, "records": records, "matchedNamesFr": matched_names_fr}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Path to IHO_results.zip")
    args = parser.parse_args()
    dataset = build_dataset(args.archive)
    OUTPUT.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(
        f"Wrote {len(dataset['records'])} IHO records; matched "
        f"{len(dataset['matchedNamesFr'])} French marine labels to {OUTPUT}"
    )


if __name__ == "__main__":
    main()
