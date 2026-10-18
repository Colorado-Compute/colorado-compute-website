"""Rebuild the One Tax map data from public Census files (run once a decade, with each new Census).

Outputs (copy into site/public/data/one-tax/):
  co.topo.json  1,447 Colorado census tracts, simplified for the web, one object "tracts".
                Properties per tract: GEOID, p (2020 population), a (land area, m^2), c (county FIPS),
                t (tract name), and f (borrowed density, people per sq mi) on tracts with no residents.
  lookup.json   {"cty": {fips: county name}, "places": [[name, pop, lat, lon]...] (places of 500+),
                 "zips": [[zcta, lat, lon]...]}

Inputs (download from www2.census.gov into one folder, then run this script from it):
  programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/Colorado/co2020.pl.zip
  geo/tiger/GENZ2020/shp/cb_2020_08_tract_500k.zip
  geo/docs/maps-data/data/gazetteer/2020_Gazetteer/2020_Gaz_zcta_national.zip
Needs: pip install geopandas pyogrio; npx mapshaper (any 0.6.x).

Rules this encodes (see 02_framework/one_tax_on_land.md):
  - density = 2020 residents / land area (water excluded), by census tract
  - a tract with no residents borrows the density of the tracts that touch it
"""
import json, subprocess, zipfile, glob
import geopandas as gpd

M2_SQMI = 2589988.11
for z in glob.glob("*.zip"):
    zipfile.ZipFile(z).extractall(".")

# PL 94-171 geographic header: field 2 SUMLEV, 4 GEOCOMP, 8 GEOID, 84 AREALAND, 87 NAME, 90 POP100, 92/93 INTPTLAT/LON
with open("cogeo2020.pl", encoding="latin1") as fh:
    rows = [l.rstrip("\n").split("|") for l in fh]
tr, cty, places = {}, {}, []
for r in rows:
    if r[4] != "00":
        continue
    if r[2] == "140":
        tr[r[8][-11:]] = (int(r[90]), int(r[84]))
    if r[2] == "050":
        cty[r[8][-3:]] = r[87].replace(" County", "")
    if r[2] == "160" and int(r[90]) >= 500:
        name = r[87]
        for s in (" city", " town", " CDP", " (balance)"):
            name = name.replace(s, "")
        places.append([name, int(r[90]), round(float(r[92]), 4), round(float(r[93]), 4)])
places.sort(key=lambda x: -x[1])

g = gpd.read_file("cb_2020_08_tract_500k.shp")
g["p"] = g.GEOID.map(lambda x: tr[x][0])
g["a"] = g.GEOID.map(lambda x: tr[x][1])
g["c"] = g.COUNTYFP
g["t"] = g.NAME

# Borrowed density for tracts with no residents: neighbors' residents / neighbors' land.
gp = g.to_crs(26913)
fill = {}
for i in g.index[g.p == 0]:
    shape = gp.loc[i].geometry.buffer(1)
    nb = gp[gp.geometry.intersects(shape) & (gp.index != i) & (gp.p > 0)]
    fill[g.loc[i, "GEOID"]] = round(nb.p.sum() / (nb.a.sum() / M2_SQMI), 2)
g["f"] = g.GEOID.map(fill)

g[["GEOID", "p", "a", "c", "t", "f", "geometry"]].to_crs(4326).to_file("tracts.geojson", driver="GeoJSON")
subprocess.run(["npx", "mapshaper", "-i", "tracts.geojson", "-rename-layers", "tracts",
                "-simplify", "12%", "keep-shapes", "weighted",
                "-o", "co.topo.json", "format=topojson", "quantization=60000"], check=True)

zips = []
with open("2020_Gaz_zcta_national.txt") as fh:
    for line in fh:
        f = line.split("\t")
        if f[0][:2] in ("80", "81"):
            zips.append([f[0], round(float(f[5]), 4), round(float(f[6].strip()), 4)])
with open("lookup.json", "w") as fh:
    json.dump({"cty": cty, "places": places, "zips": zips}, fh, separators=(",", ":"))

K, E = 0.0000107, 1.4
d = g.apply(lambda r: r.f if r.p == 0 else r.p / (r.a / M2_SQMI), axis=1)
total = (g.a * 10.7639104 * K * d ** E).sum()
print(f"tracts={len(g)} zero-pop={len(fill)} total=${total/1e9:.2f}B a year")
