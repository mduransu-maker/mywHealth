#!/usr/bin/env bash
# Mount a built MicroFit DMG and confirm the installer layout files are present.
# This check does not talk to Finder and does not capture the screen.
set -euo pipefail

DMG_DIR="${1:-src-tauri/target/release/bundle/dmg}"
OUT_DIR="${2:-dmg-preview}"
EXPECTED_APP_X=180
EXPECTED_APP_Y=196
EXPECTED_APPS_X=480
EXPECTED_APPS_Y=196
POSITION_TOLERANCE=12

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

python3 - "${BACKGROUND_FILE}" <<'PY'
import sys
from PIL import Image

path = sys.argv[1]
with Image.open(path) as image:
    width, height = image.size
    dpi = image.info.get("dpi", (72, 72))
print(f"Background: {width}×{height} @ {dpi[0]:.1f} DPI")
if (width, height) != (1320, 800):
    raise SystemExit(f"Expected a 1320×800 Retina background, got {width}×{height}")
if abs(float(dpi[0]) - 144) > 1:
    raise SystemExit(f"Expected background DPI near 144, got {dpi[0]}")
PY

python3 - "${MOUNT_DIR}/.DS_Store" "${OUT_DIR}/ds-store-layout.txt" \
  "${EXPECTED_APP_X}" "${EXPECTED_APP_Y}" "${EXPECTED_APPS_X}" "${EXPECTED_APPS_Y}" "${POSITION_TOLERANCE}" <<'PY'
import sys
from ds_store import DSStore

store_path, out_path, exp_app_x, exp_app_y, exp_apps_x, exp_apps_y, tol = sys.argv[1:]
exp = {
    "app": (float(exp_app_x), float(exp_app_y)),
    "apps": (float(exp_apps_x), float(exp_apps_y)),
}
tol = float(tol)

with DSStore.open(store_path, "r") as store:
    window = store["."]["bwsp"]
    view = store["."]["icvp"]
    positions = {}
    for name in ("MicroFit.app", "MicroFit", "Applications"):
        try:
            positions[name] = store[name]["Iloc"]
        except KeyError:
            pass

print("Window:", window)
print("backgroundType:", None if not isinstance(view, dict) else view.get("backgroundType"))
print("Positions:", positions)

with open(out_path, "w", encoding="utf-8") as handle:
    handle.write(repr(window) + "\n")
    handle.write(repr(positions) + "\n")

bounds = str(window.get("WindowBounds", "")) if isinstance(window, dict) else ""
if "660" not in bounds or "400" not in bounds:
    raise SystemExit(f"Unexpected DMG window bounds: {window}")
if not isinstance(view, dict) or int(view.get("backgroundType", 0)) != 2:
    raise SystemExit("DMG background picture is not enabled")

app_pos = positions.get("MicroFit.app") or positions.get("MicroFit")
apps_pos = positions.get("Applications")
if not app_pos or not apps_pos:
    raise SystemExit(f"Missing icon positions in .DS_Store: {positions}")

errors = []
for label, got, expected in (
    ("MicroFit", app_pos, exp["app"]),
    ("Applications", apps_pos, exp["apps"]),
):
    if abs(float(got[0]) - expected[0]) > tol or abs(float(got[1]) - expected[1]) > tol:
        errors.append(f"{label}: got {got}, expected {expected} ± {tol}")
if errors:
    raise SystemExit("DS_Store icon positions do not match the DMG layout:\n" + "\n".join(errors))
print("DMG layout records match the configured window.")
PY

python3 scripts/render-dmg-preview.py \
  --background "${BACKGROUND_FILE}" \
  --icon src-tauri/icons/icon-1024.png \
  --out "${OUT_DIR}/dmg-window-preview-composite.png"

echo "Wrote labeled preview composite to ${OUT_DIR}/dmg-window-preview-composite.png"
