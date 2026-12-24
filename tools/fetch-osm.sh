#!/usr/bin/env bash
# Downloads the raw OpenStreetMap extract that build-city.mjs compiles. Data (c) OpenStreetMap contributors, ODbL.
B="40.7508,-73.9915,40.7648,-73.9725"
Q="[out:json][timeout:120];(way[\"building\"]($B);way[\"building:part\"]($B);relation[\"building\"]($B);relation[\"building:part\"]($B);way[\"highway\"]($B);way[\"leisure\"]($B);node[\"highway\"=\"traffic_signals\"]($B);node[\"natural\"=\"tree\"]($B);node[\"shop\"][\"name\"]($B);node[\"amenity\"~\"cafe|restaurant|fast_food|theatre\"][\"name\"]($B););out tags geom;"
curl -s -m 180 -A "snow-city-game/1.0" --data-urlencode "data=$Q" https://overpass-api.de/api/interpreter -o "${1:-osm.json}" -w "%{http_code} %{size_download}\n"
