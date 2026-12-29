#!/usr/bin/env bash
# Packs the files for a release. Run "pio run" first, then from the project folder:
#   bash firmware/scripts/pack_release.sh 1.0.0 release
set -euo pipefail
version=$1 out=$2
build=firmware/.pio/build/esp32
packages=${PLATFORMIO_CORE_DIR:-$HOME/.platformio}/packages
mkdir -p "$out"

# One file for an empty ESP32, written to address 0x0. The addresses match partitions.csv.
pio pkg exec -p tool-esptoolpy -- esptool.py --chip esp32 merge_bin -o "$out/sandroid-$version-install.bin" \
  --flash_mode dio --flash_freq 40m --flash_size 4MB \
  0x1000 "$build/bootloader.bin" 0x8000 "$build/partitions.bin" \
  0xe000 "$packages/framework-arduinoespressif32/tools/partitions/boot_app0.bin" 0x10000 "$build/firmware.bin"

# For a table that already runs Sandroid: "Firmware update" on its web page.
cp "$build/firmware.bin" "$out/sandroid-$version-update.bin"

# Only the parts that the guide uses
parts="$(mktemp -d)/sandroid-$version-print-files"
mkdir "$parts"
for part in shell tray elbow_drive lower_arm elbow_block upper_arm sleeves gear_spacer bearing_test rail_test; do
  cp "design/print/$part.stl" "$parts/"
done
cp LICENSE.md "$parts/"
(cd "$parts/.." && zip -qr - "$(basename "$parts")") > "$out/sandroid-$version-print-files.zip"

cp docs/assembly-guide.pdf "$out/sandroid-$version-assembly-guide.pdf"
ls -l "$out"
