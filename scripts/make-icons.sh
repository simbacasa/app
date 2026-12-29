#!/bin/sh
# Builds the browser icon and the lion at the top of our PDFs from the current
# round logo, public/icons/icon-512.png (needs ImageMagick 7).
# The other icons are finished files. Don't rebuild them from
# brand/simba-logo-source.png: that is the older lion with thinner rays.
# Run from the Code folder: sh scripts/make-icons.sh
set -e
SRC=public/icons/icon-512.png
# 128 colours look the same and keep the files light, as every visitor may load the icon.
magick "$SRC" -colors 128 -strip -define png:compression-level=9 src/app/icon.png
# Printed about 13 mm wide. The PDF cuts the circle itself, so the green fills the corners.
magick "$SRC" -background "#023F3A" -flatten -resize 192x192 -colors 128 -strip -define png:compression-level=9 public/brand-mark.png
echo "Icons written."
