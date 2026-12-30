#!/usr/bin/env bash
# Mount a built MicroFit DMG, confirm the Finder layout, and capture a preview.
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

# Finder addresses disks by volume name under /Volumes. A custom /tmp mount
# point is invisible to Finder and caused "Can't get disk MicroFit".
if [[ -d /Volumes/MicroFit ]]; then
  hdiutil detach /Volumes/MicroFit -quiet || hdiutil detach /Volumes/MicroFit -force -quiet || true
fi

cleanup() {
  osascript -e 'tell application "Finder" to close every window' >/dev/null 2>&1 || true
  if [[ -d /Volumes/MicroFit ]]; then
    hdiutil detach /Volumes/MicroFit -quiet || hdiutil detach /Volumes/MicroFit -force -quiet || true
  fi
}
trap cleanup EXIT

hdiutil attach "${DMG_PATH}" -readonly -noverify
MOUNT_DIR="/Volumes/MicroFit"
if [[ ! -d "${MOUNT_DIR}" ]]; then
  echo "DMG did not mount at ${MOUNT_DIR}" >&2
  ls -la /Volumes >&2 || true
  exit 1
fi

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

BACKGROUND_FILE="$(find "${MOUNT_DIR}/.background" -type f \( -name '*.png' -o -name '*.jpg' -o -name '*.gif' \) -print -quit || true)"
if [[ -z "${BACKGROUND_FILE}" ]]; then
  echo "DMG background image is missing" >&2
  exit 1
fi

echo "Background file: ${BACKGROUND_FILE}"
sips -g pixelWidth -g pixelHeight -g dpiWidth -g dpiHeight "${BACKGROUND_FILE}"
cp "${BACKGROUND_FILE}" "${OUT_DIR}/dmg-background-from-image.png"

PIXEL_W="$(sips -g pixelWidth "${BACKGROUND_FILE}" | awk '/pixelWidth/ {print $2}')"
PIXEL_H="$(sips -g pixelHeight "${BACKGROUND_FILE}" | awk '/pixelHeight/ {print $2}')"
DPI_W="$(sips -g dpiWidth "${BACKGROUND_FILE}" | awk '/dpiWidth/ {print $2}')"
if [[ "${PIXEL_W}" != "1320" || "${PIXEL_H}" != "800" ]]; then
  echo "Expected a 1320×800 Retina background, got ${PIXEL_W}×${PIXEL_H}" >&2
  exit 1
fi
python3 - "${DPI_W}" <<'PY'
import sys
dpi = float(sys.argv[1])
if abs(dpi - 144) > 1:
    raise SystemExit(f"Expected background DPI near 144, got {dpi}")
PY

python3 -m pip install --quiet ds-store
python3 - "${MOUNT_DIR}/.DS_Store" "${OUT_DIR}/ds-store-layout.txt" \
  "${EXPECTED_APP_X}" "${EXPECTED_APP_Y}" "${EXPECTED_APPS_X}" "${EXPECTED_APPS_Y}" "${POSITION_TOLERANCE}" <<'PY'
import sys
from ds_store import DSStore

store_path, out_path, exp_app_x, exp_app_y, exp_apps_x, exp_apps_y, tol = sys.argv[1:]
exp_app_x, exp_app_y = float(exp_app_x), float(exp_app_y)
exp_apps_x, exp_apps_y = float(exp_apps_x), float(exp_apps_y)
tol = float(tol)

positions = {}
window = None
view = None
with DSStore.open(store_path, "r") as store:
    window = store["."]["bwsp"]
    view = store["."]["icvp"]
    for name in ("MicroFit.app", "MicroFit", "Applications"):
        try:
            positions[name] = store[name]["Iloc"]
        except KeyError:
            pass

print("Window:", window)
print("View:", {k: view.get(k) for k in ("iconSize", "textSize", "backgroundType", "arrangeBy") if isinstance(view, dict)})
print("Positions:", positions)

with open(out_path, "w", encoding="utf-8") as handle:
    handle.write(repr(window) + "\n")
    handle.write(repr(positions) + "\n")

if not isinstance(window, dict) or "660" not in str(window.get("WindowBounds", "")) or "400" not in str(window.get("WindowBounds", "")):
    raise SystemExit(f"Unexpected DMG window bounds: {window}")
if not isinstance(view, dict) or int(view.get("backgroundType", 0)) != 2:
    raise SystemExit(f"DMG background picture is not enabled: {view}")

def find_pos(*names):
    for name in names:
        if name in positions:
            return positions[name]
    return None

app_pos = find_pos("MicroFit.app", "MicroFit")
apps_pos = find_pos("Applications")
if not app_pos or not apps_pos:
    raise SystemExit(f"Missing icon positions in .DS_Store: {positions}")

errors = []
for label, got, expected in (
    ("MicroFit x", app_pos[0], exp_app_x),
    ("MicroFit y", app_pos[1], exp_app_y),
    ("Applications x", apps_pos[0], exp_apps_x),
    ("Applications y", apps_pos[1], exp_apps_y),
):
    if abs(float(got) - expected) > tol:
        errors.append(f"{label}: got {got}, expected {expected} ± {tol}")
if errors:
    raise SystemExit("DS_Store icon positions do not match the DMG layout:\n" + "\n".join(errors))
print("DS_Store icon positions match the configured layout.")
PY

VOLUME_NAME="MicroFit"
echo "Volume name: ${VOLUME_NAME}"

open "${MOUNT_DIR}"

LAYOUT=""
for attempt in 1 2 3 4 5 6; do
  if LAYOUT="$(osascript - "${VOLUME_NAME}" <<'APPLESCRIPT'
on run argv
  set volumeName to item 1 of argv
  tell application "Finder"
    activate
    if not (exists disk volumeName) then error "disk not visible yet"
    tell disk volumeName
      open
      delay 1
      set windowBounds to bounds of container window
      set appName to "MicroFit"
      if not (exists item appName) then set appName to "MicroFit.app"
      set appPos to position of item appName
      set appsPos to position of item "Applications"
      set bgPicture to ""
      try
        set bgPicture to background picture of icon view options of container window as string
      end try
      return (item 1 of windowBounds as string) & "," & (item 2 of windowBounds as string) & "," & (item 3 of windowBounds as string) & "," & (item 4 of windowBounds as string) & "|" & (item 1 of appPos as string) & "," & (item 2 of appPos as string) & "|" & (item 1 of appsPos as string) & "," & (item 2 of appsPos as string) & "|" & bgPicture
    end tell
  end tell
end run
APPLESCRIPT
  )"; then
    break
  fi
  echo "Finder could not read the DMG window yet (attempt ${attempt}); retrying..."
  sleep 2
done

if [[ -z "${LAYOUT}" ]]; then
  echo "Finder never saw the mounted MicroFit disk" >&2
  exit 1
fi

echo "Finder layout: ${LAYOUT}"
printf '%s\n' "${LAYOUT}" > "${OUT_DIR}/finder-layout.txt"

IFS='|' read -r BOUNDS APP_POS APPS_POS BG_PICTURE <<< "${LAYOUT}"
IFS=',' read -r WIN_L WIN_T WIN_R WIN_B <<< "${BOUNDS}"
IFS=',' read -r APP_X APP_Y <<< "${APP_POS}"
IFS=',' read -r APPS_X APPS_Y <<< "${APPS_POS}"

python3 - "${APP_X}" "${APP_Y}" "${APPS_X}" "${APPS_Y}" "${EXPECTED_APP_X}" "${EXPECTED_APP_Y}" "${EXPECTED_APPS_X}" "${EXPECTED_APPS_Y}" "${POSITION_TOLERANCE}" <<'PY'
import sys
app_x, app_y, apps_x, apps_y, exp_app_x, exp_app_y, exp_apps_x, exp_apps_y, tol = map(float, sys.argv[1:])
errors = []
for label, got, expected in (
    ("MicroFit x", app_x, exp_app_x),
    ("MicroFit y", app_y, exp_app_y),
    ("Applications x", apps_x, exp_apps_x),
    ("Applications y", apps_y, exp_apps_y),
):
    if abs(got - expected) > tol:
        errors.append(f"{label}: got {got}, expected {expected} ± {tol}")
if errors:
    raise SystemExit("Icon positions do not match the DMG layout:\n" + "\n".join(errors))
print("Icon positions match the configured layout.")
PY

if [[ -z "${BG_PICTURE}" ]]; then
  echo "Finder did not report a background picture" >&2
  exit 1
fi
echo "Finder background picture: ${BG_PICTURE}"

WIN_W=$((WIN_R - WIN_L))
WIN_H=$((WIN_B - WIN_T))
echo "Finder window bounds: ${WIN_L},${WIN_T} ${WIN_W}×${WIN_H}"

sleep 1
if ! screencapture -x -R"${WIN_L},${WIN_T},${WIN_W},${WIN_H}" "${OUT_DIR}/dmg-window.png"; then
  echo "Region capture failed; capturing the full screen instead" >&2
  screencapture -x "${OUT_DIR}/dmg-window.png"
fi

if [[ ! -s "${OUT_DIR}/dmg-window.png" ]]; then
  echo "Failed to capture the DMG window" >&2
  exit 1
fi

echo "Wrote preview to ${OUT_DIR}/dmg-window.png"
