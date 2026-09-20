#!/usr/bin/env python3
"""Bake additional avatar base bodies from the CC0 resident base mesh.

Phase 5 (Beyond MakeHuman), Option B.

Source: public/avatars/resident.glb — MPFB example by met4citizen, derived
from MakeHuman/MPFB, dedicated to the public domain under CC0 1.0
(see public/avatars/credits.txt). Derivatives of a CC0 work carry no
additional encumbrance.

Method: deterministic, scripted vertex deformation ("bake") applied in
place to a copy of the source GLB's binary buffer. The skeleton, bone
names, skinning (joints/weights), UVs, materials and node hierarchy are
byte-identical to the source — only POSITION (and recomputed NORMAL)
floats change. Face morph targets are appended analytically at load by
lib/resident-model.js (deformFace), so they keep working on the baked
bases without any baked morph data.

Why scripted instead of Blender: no DCC tool is available in the build
environment, and the Blender Studio base meshes are unrigged (rigging
them here would be worse than useless). Deforming the already-rigged
CC0 base keeps every name-coupled system (animate(), foot planner,
eye/hair attachments, shared-geometry instancing) working unchanged.

Outputs:
  public/avatars/resident-masculine.glb
  public/avatars/resident-athletic.glb

Usage:
  python3 scripts/bake-avatar-bases.py

The script is idempotent: it always bakes from resident.glb and prints
validation metrics (shoulder/hip/waist widths, chest depth, neck radius,
eye-region drift, triangle counts). Non-zero exit on any check failure.
"""

import json
import struct
import sys

import numpy as np

SRC = "public/avatars/resident.glb"
OUT = {
    "masculine": "public/avatars/resident-masculine.glb",
    "athletic": "public/avatars/resident-athletic.glb",
}

# ---------------------------------------------------------------- helpers

def sstep(e0, e1, x):
    """Smoothstep that tolerates e0 > e1 (reversed = falling edge)."""
    if e0 > e1:
        return 1.0 - sstep(e1, e0, x)
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def gauss(x, mu, sig):
    return np.exp(-(((x - mu) / sig) ** 2))


# ---------------------------------------------------------------- deformation

BODY_MESHES = {"base", "female_casualsuit01"}


def deform_body(v, P):
    """Proportional body reshaping. v: (N,3) float array, modified in place."""
    x, y, z = v[:, 0].copy(), v[:, 1].copy(), v[:, 2].copy()
    ax = np.abs(x)
    sx = np.sign(x)

    # Shoulders: widen the shoulder band (deltoid / clavicle zone).
    band = gauss(y, 1.38, 0.10) * sstep(0.04, 0.10, ax)
    x = x * (1.0 + P["shoulder"] * band)

    # Chest: flatten breast projection, add upper-pec fullness.
    for s in (1.0, -1.0):
        d2 = ((x - s * 0.075) / 0.10) ** 2 + ((y - 1.293) / 0.11) ** 2
        z = z - P["breast_flat"] * np.exp(-d2) * sstep(0.0, 0.06, z)
    d2 = ((ax - 0.07) / 0.09) ** 2 + ((y - 1.365) / 0.07) ** 2
    z = z + P["pec"] * np.exp(-d2) * sstep(0.0, 0.05, z)

    # Waist: straighten (masculine) or tighten (athletic).
    band = sstep(1.02, 1.12, y) * (1.0 - sstep(1.28, 1.36, y)) * sstep(0.05, 0.10, ax)
    x = x * (1.0 + P["waist"] * band)

    # Hips: narrow toward a straighter hip line.
    band = sstep(0.80, 0.88, y) * (1.0 - sstep(1.02, 1.10, y)) * sstep(0.05, 0.10, ax)
    x = x * (1.0 - P["hip_narrow"] * band)

    # Neck: thicken below the jawline.
    band = sstep(1.42, 1.47, y) * (1.0 - sstep(1.53, 1.58, y))
    s = 1.0 + P["neck"] * band
    x = x * s
    z = 0.005 + (z - 0.005) * s

    # Arms: radial thickening around the arm axis (A-pose, axis y=1.398 z=0.02).
    arm = sstep(0.15, 0.20, ax) * (1.0 - sstep(0.52, 0.58, ax))
    arm *= sstep(1.26, 1.32, y) * (1.0 - sstep(1.46, 1.52, y))
    s = 1.0 + P["arm"] * arm
    y = 1.398 + (y - 1.398) * s
    z = 0.02 + (z - 0.02) * s

    # Legs: radial thickening around the thigh axis.
    xax = 0.105 + (0.928 - y) * (0.046 / 0.415)
    leg = sstep(0.95, 0.88, y) * (1.0 - sstep(0.42, 0.36, y))
    dx = x - sx * xax
    dz = z - 0.03
    s = 1.0 + P["leg"] * leg
    x = sx * xax + dx * s
    z = 0.03 + dz * s

    # Athletic muscle definition (subtle surface bumps).
    d2 = ((ax - 0.21) / 0.075) ** 2 + ((y - 1.40) / 0.09) ** 2  # deltoids
    bump = P["delt"] * np.exp(-d2)
    nrm = np.sqrt((x - sx * 0.21) ** 2 + (y - 1.40) ** 2 + (z - 0.02) ** 2) + 1e-6
    x = x + (x - sx * 0.21) / nrm * bump
    z = z + (z - 0.02) / nrm * bump
    d2 = ((ax - 0.075) / 0.08) ** 2 + ((y - 1.36) / 0.06) ** 2  # pecs
    z = z + P["pec2"] * np.exp(-d2) * sstep(0.02, 0.06, z)
    ab = np.exp(-((ax / 0.07) ** 2)) * np.exp(-(((y - 1.13) / 0.09) ** 2))  # abs
    z = z + P["abs"] * ab * sstep(0.02, 0.05, z)
    d2 = ((ax - xax) / 0.07) ** 2 + ((y - 0.72) / 0.14) ** 2  # quads
    z = z + P["quad"] * np.exp(-d2) * sstep(0.0, 0.06, z)

    v[:, 0], v[:, 1], v[:, 2] = x, y, z


def deform_face(v, P):
    """Head/face reshaping. Applied to every head-region mesh for consistency."""
    x, y, z = v[:, 0].copy(), v[:, 1].copy(), v[:, 2].copy()
    ax = np.abs(x)

    # Jaw: widen + square the jawline (front-weighted so the ponytail is untouched).
    jband = gauss(y, 1.55, 0.05) * sstep(0.015, 0.04, ax)
    jband *= sstep(1.50, 1.53, y) * (1.0 - sstep(1.60, 1.63, y))
    jband *= sstep(-0.03, 0.03, z)
    x = x * (1.0 + P["jaw"] * jband)

    # Brow: slight forward projection for a heavier brow ridge.
    z = z + P["brow"] * gauss(y, 1.685, 0.025) * sstep(0.10, 0.13, z)

    v[:, 0], v[:, 1], v[:, 2] = x, y, z


PARAMS = {
    "masculine": dict(shoulder=0.16, breast_flat=0.045, pec=0.012, waist=0.07,
                      hip_narrow=0.08, neck=0.12, arm=0.08, leg=0.06,
                      delt=0.004, pec2=0.004, abs=0.0, quad=0.004,
                      jaw=0.07, brow=0.004),
    "athletic": dict(shoulder=0.08, breast_flat=0.020, pec=0.018, waist=-0.02,
                     hip_narrow=0.03, neck=0.06, arm=0.04, leg=0.04,
                     delt=0.010, pec2=0.010, abs=0.005, quad=0.010,
                     jaw=0.03, brow=0.002),
}

# ---------------------------------------------------------------- GLB surgery

def load_glb(path):
    data = bytearray(open(path, "rb").read())
    assert data[0:4] == b"glTF"
    json_len = struct.unpack("<I", data[12:16])[0]
    js = json.loads(data[20:20 + json_len])
    bin_off = 20 + ((json_len + 3) // 4) * 4
    bin_len = struct.unpack("<I", data[bin_off:bin_off + 4])[0]
    assert data[bin_off + 4:bin_off + 8] == b"BIN\x00"
    return js, data, bin_off + 8, bin_len


def accessor_range(js, bin_start, idx):
    a = js["accessors"][idx]
    bv = js["bufferViews"][a["bufferView"]]
    assert bv.get("byteStride") in (None, 0), f"interleaved accessor {idx}"
    start = bin_start + bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    n = a["count"] * {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    return start, n


def get_floats(data, js, bin_start, idx):
    start, n = accessor_range(js, bin_start, idx)
    return np.frombuffer(data, dtype="<f4", count=n, offset=start).reshape(-1, 3).copy()


def put_floats(data, js, bin_start, idx, arr):
    start, n = accessor_range(js, bin_start, idx)
    assert arr.size == n, f"size mismatch on accessor {idx}"
    data[start:start + n * 4] = np.ascontiguousarray(arr, dtype="<f4").tobytes()


def recompute_normals(v, idx):
    v0, v1, v2 = v[idx[:, 0]], v[idx[:, 1]], v[idx[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    n = np.zeros_like(v)
    np.add.at(n, idx[:, 0], fn)
    np.add.at(n, idx[:, 1], fn)
    np.add.at(n, idx[:, 2], fn)
    l = np.linalg.norm(n, axis=1, keepdims=True)
    n /= np.maximum(l, 1e-12)
    return n


def get_indices(data, js, bin_start, idx):
    a = js["accessors"][idx]
    bv = js["bufferViews"][a["bufferView"]]
    start = bin_start + bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    dtype = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32}[a["componentType"]]
    return np.frombuffer(data, dtype=dtype, count=a["count"], offset=start).reshape(-1, 3).copy()


# ---------------------------------------------------------------- metrics

def width_at(v, y0, y1):
    sel = (v[:, 1] >= y0) & (v[:, 1] <= y1)
    return np.abs(v[sel][:, 0]).max()


def metrics(meshes):
    """Mesh-aware proportions. The 'base' body mesh has its clothed torso
    region removed, so chest/waist/hip are measured on the casualsuit."""
    vb, vc = meshes["base"], meshes["female_casualsuit01"]
    chest = vc[(vc[:, 1] > 1.30) & (vc[:, 1] < 1.40) & (np.abs(vc[:, 0]) < 0.15)]
    return {
        "shoulder": width_at(vb, 1.35, 1.45),
        "chest_z": chest[:, 2].max() if len(chest) else float("nan"),
        "waist": width_at(vc, 1.12, 1.24),
        "hip": width_at(vc, 0.88, 1.00),
        "neck_r": np.hypot(vb[:, 0], vb[:, 2] - 0.005)[(vb[:, 1] > 1.47) & (vb[:, 1] < 1.52)].mean(),
        "eye_drift": None,  # filled by caller
    }


# ---------------------------------------------------------------- main

def bake(body_type):
    js, data, bin_start, _ = load_glb(SRC)
    P = PARAMS[body_type]
    deformed = {}
    base_eye = 0.0
    total_tris = 0

    for mesh in js["meshes"]:
        for prim in mesh["primitives"]:
            pos_idx = prim["attributes"]["POSITION"]
            v = get_floats(data, js, bin_start, pos_idx)
            if not np.isfinite(v).all():
                raise SystemExit(f"non-finite input in {mesh['name']}")
            orig = v.copy()
            if mesh["name"] in BODY_MESHES:
                deform_body(v, P)
            deform_face(v, P)
            idx = get_indices(data, js, bin_start, prim["indices"])
            total_tris += len(idx)
            n = recompute_normals(v, idx)
            put_floats(data, js, bin_start, pos_idx, v)
            if "NORMAL" in prim["attributes"]:
                put_floats(data, js, bin_start, prim["attributes"]["NORMAL"], n)
            if mesh["name"] not in deformed:
                deformed[mesh["name"]] = v
            if mesh["name"] == "base":
                # eye-region drift: verts near the eye line must barely move
                sel = (np.abs(v[:, 0] - 0.032) < 0.01) & (np.abs(v[:, 1] - 1.65) < 0.02)
                sel |= (np.abs(v[:, 0] + 0.032) < 0.01) & (np.abs(v[:, 1] - 1.65) < 0.02)
                base_eye = np.linalg.norm(v[sel] - orig[sel], axis=1).max() if sel.any() else 0.0

    # provenance
    js["asset"]["extras"] = {
        "bakedFrom": "public/avatars/resident.glb",
        "bodyType": body_type,
        "bakeScript": "scripts/bake-avatar-bases.py",
        "license": "CC0-1.0 (derived from a CC0-1.0 source)",
    }
    json_bytes = json.dumps(js, separators=(",", ":")).encode("utf-8")
    json_pad = ((len(json_bytes) + 3) // 4) * 4
    json_bytes = json_bytes + b" " * (json_pad - len(json_bytes))

    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, 12 + 8 + json_pad + 8 + len(data[bin_start:]))
    out += struct.pack("<II", json_pad, 0x4E4F534A) + json_bytes
    bin_blob = bytes(data[bin_start:])
    out += struct.pack("<II", len(bin_blob), 0x004E4942) + bin_blob

    with open(OUT[body_type], "wb") as f:
        f.write(out)

    m = metrics(deformed)
    m["eye_drift"] = base_eye
    m["tris"] = total_tris
    m["bytes"] = len(out)
    return m


def main():
    src_js, _, _, _ = load_glb(SRC)
    src_names = sorted(
        src_js["nodes"][i]["name"]
        for i in src_js["skins"][0]["joints"]
        if src_js["nodes"][i].get("name")
    )
    results = {}
    for bt in ("masculine", "athletic"):
        results[bt] = bake(bt)

    # ---- validation
    ok = True
    for bt in ("masculine", "athletic"):
        js, _, _, _ = load_glb(OUT[bt])
        names = sorted(
            js["nodes"][i]["name"]
            for i in js["skins"][0]["joints"]
            if js["nodes"][i].get("name")
        )
        if names != src_names:
            print(f"FAIL {bt}: bone names changed"); ok = False
        nverts = sum(
            js["accessors"][p["attributes"]["POSITION"]]["count"]
            for m in js["meshes"] for p in m["primitives"]
        )
        src_nverts = sum(
            src_js["accessors"][p["attributes"]["POSITION"]]["count"]
            for m in src_js["meshes"] for p in m["primitives"]
        )
        if nverts != src_nverts:
            print(f"FAIL {bt}: vertex count changed {src_nverts} -> {nverts}"); ok = False
        m = results[bt]
        print(f"--- {bt} ---")
        for k, val in m.items():
            print(f"  {k}: {val:.4f}" if isinstance(val, float) else f"  {k}: {val}")
        if m["eye_drift"] > 0.004:
            print(f"FAIL {bt}: eye-region drift {m['eye_drift']:.4f} > 4mm"); ok = False

    # compare against unmodified source proportions
    js0, data0, bin0, _ = load_glb(SRC)
    src_meshes = {}
    for m in js0["meshes"]:
        p = m["primitives"][0]
        src_meshes[m["name"]] = get_floats(data0, js0, bin0, p["attributes"]["POSITION"])
    s0 = metrics(src_meshes)
    for bt in ("masculine", "athletic"):
        m = results[bt]
        d_sh = (m["shoulder"] - s0["shoulder"]) / s0["shoulder"]
        d_hp = (m["hip"] - s0["hip"]) / s0["hip"]
        ratio_gain = (m["shoulder"] / m["hip"]) / (s0["shoulder"] / s0["hip"]) - 1
        print(f"{bt}: shoulder {d_sh:+.1%}, hip {d_hp:+.1%}, shoulder/hip ratio {ratio_gain:+.1%}")
        need = 0.08 if bt == "masculine" else 0.03
        if ratio_gain < need:
            print(f"FAIL {bt}: ratio gain {ratio_gain:.1%} < {need:.0%}"); ok = False

    if not ok:
        sys.exit(1)
    print("BAKE OK")


if __name__ == "__main__":
    main()
