#!/usr/bin/env python3
"""Extract and simplify IHO Sea Areas v3 polygons used by World Atlas."""

from __future__ import annotations

import json
import pathlib
import struct
import sys
import zipfile

INITIAL_TOLERANCE_DEGREES = 0.02
MAX_TOLERANCE_DEGREES = 4.0
FEATURE_VERTEX_BUDGET = 1_500
OUTPUT = pathlib.Path("src/renderer/src/data/geography/ihoSeaAreas.json")

# Source names that differ from the existing World Atlas marine labels.
SOURCE_TO_MAP_NAME = {
    "Andaman or Burma Sea": "Andaman Sea",
    "Balearic (Iberian Sea)": "Balearic Sea",
    "Barentsz Sea": "Barents Sea",
    "Eastern China Sea": "East China Sea",
    "Irish Sea and St. George's Channel": "Irish Sea",
    "Japan Sea": "Sea of Japan",
    "Mediterranean Sea - Eastern Basin": "Mediterranean Sea",
    "Mediterranean Sea - Western Basin": "Mediterranean Sea",
    "Molukka Sea": "Molucca Sea",
    "Inner Seas off the West Coast of Scotland": "Inner Seas",
}


def read_dbf(data: bytes) -> list[dict[str, str]]:
    count = struct.unpack_from("<I", data, 4)[0]
    header_size = struct.unpack_from("<H", data, 8)[0]
    record_size = struct.unpack_from("<H", data, 10)[0]
    fields: list[tuple[str, int]] = []
    offset = 32
    while data[offset] != 0x0D:
        descriptor = data[offset : offset + 32]
        fields.append((descriptor[:11].split(b"\0")[0].decode("ascii"), descriptor[16]))
        offset += 32

    rows = []
    for index in range(count):
        record = data[header_size + index * record_size : header_size + (index + 1) * record_size]
        values: dict[str, str] = {}
        cursor = 1
        for name, width in fields:
            values[name] = record[cursor : cursor + width].decode("cp1252", "replace").strip()
            cursor += width
        rows.append(values)
    return rows


def simplify_open_line(points: list[list[float]], tolerance: float) -> list[list[float]]:
    if len(points) <= 2:
        return points
    start = points[0]
    end = points[-1]
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    denominator = dx * dx + dy * dy
    farthest = -1.0
    farthest_index = 0
    for index in range(1, len(points) - 1):
        point = points[index]
        if denominator == 0:
            distance = (point[0] - start[0]) ** 2 + (point[1] - start[1]) ** 2
        else:
            t = max(0.0, min(1.0, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / denominator))
            distance = (point[0] - (start[0] + t * dx)) ** 2 + (point[1] - (start[1] + t * dy)) ** 2
        if distance > farthest:
            farthest = distance
            farthest_index = index

    if farthest <= tolerance * tolerance:
        return [start, end]

    left = simplify_open_line(points[: farthest_index + 1], tolerance)
    right = simplify_open_line(points[farthest_index:], tolerance)
    return left[:-1] + right


def signed_area(ring: list[list[float]]) -> float:
    return sum(
        ring[index - 1][0] * ring[index][1] - ring[index][0] * ring[index - 1][1]
        for index in range(len(ring))
    ) / 2


def simplify_ring(ring: list[list[float]], tolerance: float) -> list[list[float]] | None:
    if len(ring) < 5:
        return ring
    points = radial_filter(ring[:-1], tolerance / 2)
    first = points[0]
    farthest_index = max(
        range(1, len(points)),
        key=lambda index: (points[index][0] - first[0]) ** 2 + (points[index][1] - first[1]) ** 2,
    )
    first_arc = simplify_open_line(points[: farthest_index + 1], tolerance)
    second_arc = simplify_open_line(points[farthest_index:] + [first], tolerance)
    simplified = first_arc[:-1] + second_arc
    if len(simplified) < 4 or simplified[0] != simplified[-1]:
        return None
    source_area = signed_area(ring)
    simplified_area = signed_area(simplified)
    if simplified_area == 0:
        return None
    if simplified_area * source_area < 0:
        simplified = list(reversed(simplified))
    return simplified


def radial_filter(points: list[list[float]], tolerance: float) -> list[list[float]]:
    if len(points) < 3:
        return points
    filtered = [points[0]]
    threshold = tolerance * tolerance
    last = points[0]
    for point in points[1:]:
        if (point[0] - last[0]) ** 2 + (point[1] - last[1]) ** 2 >= threshold:
            filtered.append(point)
            last = point
    if filtered[-1] != points[-1]:
        filtered.append(points[-1])
    return filtered


def ring_bounds(ring: list[list[float]]) -> tuple[float, float, float, float]:
    longitudes = [point[0] for point in ring]
    latitudes = [point[1] for point in ring]
    return min(longitudes), min(latitudes), max(longitudes), max(latitudes)


def shp_polygon_geometry(record: bytes) -> tuple[dict, int]:
    shape_type = struct.unpack_from("<i", record, 0)[0]
    if shape_type != 5:
        raise ValueError(f"Expected Polygon shape type 5, got {shape_type}")
    part_count, point_count = struct.unpack_from("<ii", record, 36)
    part_offsets = list(struct.unpack_from(f"<{part_count}i", record, 44))
    points_offset = 44 + 4 * part_count
    all_points = [list(struct.unpack_from("<2d", record, points_offset + index * 16)) for index in range(point_count)]
    raw_rings = []
    for index, start in enumerate(part_offsets):
        end = part_offsets[index + 1] if index + 1 < len(part_offsets) else point_count
        raw = all_points[start:end]
        if len(raw) < 4:
            continue
        raw[-1] = raw[0]
        raw_rings.append(raw)

    tolerance = INITIAL_TOLERANCE_DEGREES
    while True:
        simplified_rings = [simplify_ring(ring, tolerance) for ring in raw_rings]
        simplified_rings = [ring for ring in simplified_rings if ring is not None]
        vertex_count = sum(len(ring) for ring in simplified_rings)
        if vertex_count <= FEATURE_VERTEX_BUDGET or tolerance >= MAX_TOLERANCE_DEGREES:
            break
        tolerance = min(MAX_TOLERANCE_DEGREES, tolerance * 1.7)
    if not simplified_rings:
        largest = max(raw_rings, key=lambda ring: abs(signed_area(ring)))
        simplified_rings = [largest]

    # ESRI shapefiles encode exterior rings clockwise and holes counter-clockwise.
    polygons: list[list[list[list[float]]]] = []
    exterior_rings = []
    interior_rings = [ring for ring in simplified_rings if signed_area(ring) > 0]
    for ring in simplified_rings:
        area = signed_area(ring)
        if area < 0:
            geojson_exterior = list(reversed(ring))
            polygon = [geojson_exterior]
            polygons.append(polygon)
            exterior_rings.append((geojson_exterior, abs(area), ring_bounds(ring), polygon))
    for hole in interior_rings:
        hole_bounds = ring_bounds(hole)
        owners = [
            (polygon, area)
            for _, area, bounds, polygon in exterior_rings
            if bounds[0] <= hole_bounds[0]
            and bounds[1] <= hole_bounds[1]
            and bounds[2] >= hole_bounds[2]
            and bounds[3] >= hole_bounds[3]
        ]
        if owners:
            owner = min(owners, key=lambda pair: abs(pair[1]))[0]
            owner.append(list(reversed(hole)))
    if not polygons:
        raise ValueError("Polygon record has no exterior rings")
    if len(polygons) == 1:
        return {"type": "Polygon", "coordinates": polygons[0]}, point_count
    return {"type": "MultiPolygon", "coordinates": polygons}, point_count


def read_shapes(data: bytes, source_rows: list[dict[str, str]], wanted: set[str]) -> dict[str, tuple[dict, int]]:
    shape_parts: dict[str, list[dict]] = {}
    point_counts: dict[str, int] = {}
    offset = 100
    record_index = 0
    while offset + 8 <= len(data):
        _, content_words = struct.unpack_from(">2i", data, offset)
        record_size = content_words * 2
        offset += 8
        record = data[offset : offset + record_size]
        offset += record_size
        row = source_rows[record_index]
        record_index += 1
        map_name = SOURCE_TO_MAP_NAME.get(row["NAME"], row["NAME"])
        if map_name not in wanted:
            continue
        geometry, source_points = shp_polygon_geometry(record)
        shape_parts.setdefault(map_name, []).append(geometry)
        point_counts[map_name] = point_counts.get(map_name, 0) + source_points
    if record_index != len(source_rows):
        raise ValueError(f"DBF has {len(source_rows)} records but SHP has {record_index}")
    shapes = {}
    for name, geometries in shape_parts.items():
        polygons = []
        for geometry in geometries:
            if geometry["type"] == "Polygon":
                polygons.append(geometry["coordinates"])
            else:
                polygons.extend(geometry["coordinates"])
        if len(polygons) == 1:
            shapes[name] = ({"type": "Polygon", "coordinates": polygons[0]}, point_counts[name])
        else:
            shapes[name] = ({"type": "MultiPolygon", "coordinates": polygons}, point_counts[name])
    return shapes


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python3 scripts/import-iho-sea-areas.py path/to/World_Seas_IHO_v3.zip", file=sys.stderr)
        return 2
    archive_path = pathlib.Path(sys.argv[1])
    with zipfile.ZipFile(archive_path) as archive:
        members = archive.namelist()
        dbf_name = next((name for name in members if name.endswith("World_Seas_IHO_v3.dbf")), None)
        shp_name = next((name for name in members if name.endswith("World_Seas_IHO_v3.shp")), None)
        if not dbf_name or not shp_name:
            raise ValueError("Archive must contain the IHO v3 .dbf and .shp files")
        rows = read_dbf(archive.read(dbf_name))
        label_data = json.loads(pathlib.Path("src/renderer/src/data/geography/marineLabels.json").read_text())
        wanted = {entry["name"] for entry in label_data}
        shapes = read_shapes(archive.read(shp_name), rows, wanted)

    source_by_map_name: dict[str, list[dict[str, str]]] = {}
    for row in rows:
        map_name = SOURCE_TO_MAP_NAME.get(row["NAME"], row["NAME"])
        if map_name in shapes:
            source_by_map_name.setdefault(map_name, []).append(row)

    features = []
    for map_name, (geometry, source_points) in sorted(shapes.items()):
        rows_for_name = source_by_map_name[map_name]
        features.append(
            {
                "type": "Feature",
                "geometry": geometry,
                "properties": {
                    "name": map_name,
                    "sourceName": [row["NAME"] for row in rows_for_name],
                    "ihoId": [row["ID"] for row in rows_for_name],
                    "mrgid": [int(row["MRGID"]) for row in rows_for_name],
                    "sourceVertexCount": source_points,
                },
            }
        )
    collection = {
        "type": "FeatureCollection",
        "metadata": {
            "source": "Flanders Marine Institute (2018), IHO Sea Areas version 3",
            "url": "https://www.marineregions.org/",
            "doi": "https://doi.org/10.14284/323",
            "license": "CC BY-NC-SA 4.0",
            "crs": "WGS 84 (EPSG:4326)",
            "initialSimplificationToleranceDegrees": INITIAL_TOLERANCE_DEGREES,
            "maximumSimplificationToleranceDegrees": MAX_TOLERANCE_DEGREES,
            "featureVertexBudget": FEATURE_VERTEX_BUDGET,
            "sourceFeatureCount": len(rows),
            "matchedFeatureCount": len(features),
            "matchedSourceVertexCount": sum(feature["properties"]["sourceVertexCount"] for feature in features),
        },
        "features": features,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(collection, separators=(",", ":")) + "\n")
    final_vertices = sum(
        len(ring)
        for feature in features
        for polygon in (feature["geometry"]["coordinates"] if feature["geometry"]["type"] == "MultiPolygon" else [feature["geometry"]["coordinates"]])
        for ring in polygon
    )
    print(f"Wrote {OUTPUT}: {len(features)} polygons, {final_vertices:,} vertices (matched source {collection['metadata']['matchedSourceVertexCount']:,})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
