#!/usr/bin/env bash
# Mount a built MicroFit DMG and confirm the installer layout files are present.
# This check does not talk to Finder and does not capture the screen.
set -euo pipefail

DMG_DIR="${1:-src-tauri/target/release/bundle/dmg}"
OUT_DIR="${2:-dmg-preview}"

mkdir -p "${OUT_DIR}"

DMG_PATH=""
if [[ -f "${DMG_DIR}" && "${DMG_DIR}" == *.dmg ]]; then
  DMG_PATH="${DMG_DIR}"
else
  DMG_PATH="$(find "${DMG_DIR}" -maxdepth 1 -name '*.dmg' -print -quit)"
fi

if [[ -z "${DMG_PATH}" || ! -f "${DMG_PATH}" ]]; then
  echo "No DMG found in ${DMG_DIR}" >&2
  exit 1
fi

echo "Inspecting ${DMG_PATH}"
MOUNT_DIR="$(mktemp -d /tmp/microfit-dmg.XXXXXX)"
cleanup() {
  if mount | grep -q "on ${MOUNT_DIR} "; then
    hdiutil detach "${MOUNT_DIR}" -quiet || hdiutil detach "${MOUNT_DIR}" -force -quiet || true
  fi
  rmdir "${MOUNT_DIR}" 2>/dev/null || true
}
trap cleanup EXIT

hdiutil attach "${DMG_PATH}" -mountpoint "${MOUNT_DIR}" -nobrowse -readonly -noverify

echo "Mounted contents:"
ls -la "${MOUNT_DIR}"
ls -la "${MOUNT_DIR}/.background" || true

if [[ ! -d "${MOUNT_DIR}/MicroFit.app" ]]; then
  echo "MicroFit.app is missing from the DMG" >&2
  exit 1
fi
if [[ ! -e "${MOUNT_DIR}/Applications" ]]; then
  echo "Applications drop link is missing from the DMG" >&2
  exit 1
fi
if [[ ! -f "${MOUNT_DIR}/.DS_Store" ]]; then
  echo ".DS_Store is missing; Finder layout was not written" >&2
  exit 1
fi

BACKGROUND_FILE="${MOUNT_DIR}/.background/background.png"
if [[ ! -f "${BACKGROUND_FILE}" ]]; then
  echo "DMG background image is missing" >&2
  exit 1
fi
cp "${BACKGROUND_FILE}" "${OUT_DIR}/dmg-background-from-image.png"

python3 - "${BACKGROUND_FILE}" "${MOUNT_DIR}/.DS_Store" "${OUT_DIR}/ds-store-layout.txt" <<'PY'
import struct
import sys
from pathlib import Path
from PIL import Image

background_path, store_path, out_path = sys.argv[1:]

with Image.open(background_path) as image:
    width, height = image.size
    dpi = image.info.get("dpi", (72, 72))
print(f"Background: {width}×{height} @ {dpi[0]:.1f} DPI")
if (width, height) != (1320, 800):
    raise SystemExit(f"Expected a 1320×800 Retina background, got {width}×{height}")
if abs(float(dpi[0]) - 144) > 1:
    raise SystemExit(f"Expected background DPI near 144, got {dpi[0]}")

data = Path(store_path).read_bytes()
if b"background.png" not in data:
    raise SystemExit(".DS_Store does not reference background.png")
if b"WindowBounds" not in data or b"660" not in data or b"400" not in data:
    raise SystemExit(".DS_Store is missing the 660×400 window bounds")

positions = []
offset = 0
while True:
    index = data.find(b"Ilocblob", offset)
    if index < 0:
        break
    x, y = struct.unpack_from(">II", data, index + 12)
    positions.append((x, y))
    offset = index + 8

print("Iloc positions:", positions)
expected = {(180, 196), (480, 196)}
if set(positions) != expected:
    raise SystemExit(f"Unexpected icon positions {positions}, expected {sorted(expected)}")

Path(out_path).write_text(
    "background.png present\nwindow 660x400\npositions "
    + repr(positions)
    + "\n",
    encoding="utf-8",
)
print("DMG layout records match the configured window.")
PY

python3 scripts/render-dmg-preview.py \
  --background "${BACKGROUND_FILE}" \
  --icon src-tauri/icons/icon-1024.png \
  --out "${OUT_DIR}/dmg-window-preview-composite.png"

echo "Wrote labeled preview composite to ${OUT_DIR}/dmg-window-preview-composite.png"
