#!/usr/bin/env python3
"""Import USGS Global High-Resolution River Centerlines from its Shapefile ZIP."""

from __future__ import annotations

import argparse
import json
import math
import re
import struct
import unicodedata
from pathlib import Path
from zipfile import ZipFile


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RIVER_LABELS = PROJECT_ROOT / "src/renderer/src/data/geography/physical/riverLabels.json"
OUTPUT = PROJECT_ROOT / "src/renderer/src/data/geography/physical/usgsRiverCenterlines.json"
SOURCE_URL = "https://doi.org/10.5066/P148UZ5V"
EXPECTED_STEM = "RiverHRCenterlinesCombo"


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
        raw_record = data[
            header_length + index * record_length : header_length + (index + 1) * record_length
        ]
        if raw_record[:1] == b"*":
            continue
        cursor = 1
        record: dict[str, str] = {}
        for field_name, field_length in fields:
            record[field_name] = raw_record[cursor : cursor + field_length].decode("cp1252").strip()
            cursor += field_length
        records.append(record)
    return records


def read_shapefile(data: bytes) -> list[dict[str, object]]:
    if len(data) < 100 or int.from_bytes(data[:4], "big") != 9994:
        raise ValueError("SHP file header is invalid")
    if int.from_bytes(data[28:32], "little") != 1000:
        raise ValueError("Unsupported SHP version")
    header_shape_type = int.from_bytes(data[32:36], "little")
    if header_shape_type not in {3, 13, 23}:
        raise ValueError(f"Expected a polyline shapefile, got shape type {header_shape_type}")

    features: list[dict[str, object]] = []
    offset = 100
    while offset < len(data):
        if offset + 8 > len(data):
            raise ValueError("SHP record header is truncated")
        content_length_words = int.from_bytes(data[offset + 4 : offset + 8], "big")
        content_start = offset + 8
        content_end = content_start + content_length_words * 2
        if content_end > len(data):
            raise ValueError("SHP record is truncated")
        record = data[content_start:content_end]
        shape_type = int.from_bytes(record[:4], "little")
        offset = content_end
        if shape_type == 0:
            continue
        if shape_type not in {3, 13, 23} or len(record) < 44:
            raise ValueError(f"Unsupported or truncated polyline record: {shape_type}")
        part_count = int.from_bytes(record[36:40], "little")
        point_count = int.from_bytes(record[40:44], "little")
        parts_end = 44 + part_count * 4
        points_end = parts_end + point_count * 16
        if part_count < 1 or point_count < 2 or points_end > len(record):
            raise ValueError("Polyline parts or coordinates are invalid")
        part_starts = [
            int.from_bytes(record[start : start + 4], "little")
            for start in range(44, parts_end, 4)
        ]
        part_starts.append(point_count)
        points = [
            list(struct.unpack_from("<2d", record, parts_end + index * 16))
            for index in range(point_count)
        ]
        lines = [points[first:last] for first, last in zip(part_starts, part_starts[1:])]
        if any(len(line) < 2 for line in lines):
            raise ValueError("Polyline contains a part with fewer than two points")
        features.append({"type": "MultiLineString", "coordinates": lines})

    return features


def source_aliases(record: dict[str, str]) -> list[str]:
    aliases = [record.get("NAME", "")]
    aliases.extend(re.split(r"[;,/_]+", record.get("name_alt", "")))
    return [alias.strip() for alias in aliases if alias.strip()]


def match_map_label(record: dict[str, str], labels: list[dict[str, object]]) -> dict[str, object] | None:
    english_index: dict[str, list[dict[str, object]]] = {}
    all_names_index: dict[str, list[dict[str, object]]] = {}
    for label in labels:
        english_name = normalize(str(label.get("nameEn", "")))
        if english_name:
            english_index.setdefault(english_name, []).append(label)
        for key in ("name", "nameFr", "nameEs"):
            localized_name = normalize(str(label.get(key, "")))
            if localized_name:
                all_names_index.setdefault(localized_name, []).append(label)

    candidates: list[dict[str, object]] = []
    for alias in source_aliases(record):
        candidates.extend(english_index.get(normalize(alias), []))
    if not candidates:
        for alias in source_aliases(record):
            candidates.extend(all_names_index.get(normalize(alias), []))

    unique = {
        (
            str(candidate.get("name", "")),
            str(candidate.get("nameEn", "")),
            str(candidate.get("nameEs", "")),
        ): candidate
        for candidate in candidates
    }
    return next(iter(unique.values())) if len(unique) == 1 else None


def build_dataset(archive_path: Path) -> dict[str, object]:
    with ZipFile(archive_path) as archive:
        by_basename = {Path(name).name.casefold(): name for name in archive.namelist()}
        dbf_name = by_basename.get(f"{EXPECTED_STEM}.dbf".casefold())
        shp_name = by_basename.get(f"{EXPECTED_STEM}.shp".casefold())
        if not dbf_name or not shp_name:
            raise ValueError(f"Expected {EXPECTED_STEM}.dbf and {EXPECTED_STEM}.shp in the archive")
        records = read_dbf(archive.read(dbf_name))
        geometries = read_shapefile(archive.read(shp_name))

    required_fields = {"NAME", "SYSTEM", "name_alt", "scalerank", "rivernum", "Length_km"}
    if not records or not required_fields.issubset(records[0]):
        raise ValueError("The DBF is missing one or more expected USGS fields")
    if len(records) != len(geometries):
        raise ValueError(f"DBF/SHP record count differs: {len(records)} and {len(geometries)}")

    labels = json.loads(RIVER_LABELS.read_text(encoding="utf-8"))["features"]
    features = []
    for record, geometry in zip(records, geometries):
        source_name = record["NAME"]
        try:
            length_km = float(record["Length_km"])
            scale_rank = int(record["scalerank"])
            river_number = int(record["rivernum"])
        except ValueError as error:
            raise ValueError(f"Invalid numeric attributes for {source_name}") from error
        if not math.isfinite(length_km) or length_km <= 0:
            raise ValueError(f"Invalid Length_km value for {source_name}")

        label = match_map_label(record, labels)
        fallback_name = source_name.replace("_", " ")
        features.append(
            {
                "type": "Feature",
                "geometry": geometry,
                "properties": {
                    "name": label.get("name", fallback_name) if label else fallback_name,
                    "nameEn": label.get("nameEn", source_name) if label else source_name,
                    "nameEs": label.get("nameEs", source_name) if label else source_name,
                    "rank": label.get("rank", scale_rank if 1 <= scale_rank <= 9 else 5)
                    if label
                    else (scale_rank if 1 <= scale_rank <= 9 else 5),
                    "sourceName": source_name,
                    "system": record["SYSTEM"] or None,
                    "alternateName": record["name_alt"] or None,
                    "scaleRank": scale_rank,
                    "riverNumber": river_number,
                    "lengthKm": length_km,
                    "mapLabelMatched": label is not None,
                },
            }
        )

    return {
        "type": "FeatureCollection",
        "metadata": {
            "source": "Global High-Resolution River Centerlines",
            "publisher": "U.S. Geological Survey",
            "year": 2018,
            "doi": "10.5066/P148UZ5V",
            "url": SOURCE_URL,
            "license": "CC0 1.0 Universal",
            "crs": "EPSG:4326",
            "lengthField": "Length_km",
            "lengthMethod": "Length calculated for the mapped centerlines in WGS84 World Mercator",
            "recordCount": len(features),
            "matchedMapLabelCount": sum(
                bool(feature["properties"]["mapLabelMatched"]) for feature in features
            ),
        },
        "features": features,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Path to RiverHRCenterlinesCombo.zip")
    parser.add_argument("--output", type=Path, default=OUTPUT, help="Output GeoJSON path")
    args = parser.parse_args()
    dataset = build_dataset(args.archive)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(
        f"Wrote {len(dataset['features'])} centerlines; matched "
        f"{dataset['metadata']['matchedMapLabelCount']} map labels to {args.output}"
    )


if __name__ == "__main__":
    main()
