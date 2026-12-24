#!/bin/bash
# Bundles the game into app/src/main/assets/www
set -e; cd "$(dirname "$0")"; S=www; W=app/src/main/assets/www; B=node_modules/.bin/esbuild; rm -rf $W; mkdir -p $W/fonts $W/vision $W/art
cp $S/index.html $S/style.css $W/; cp $S/licences.txt $W/ 2>/dev/null || true; cp $S/fonts/* $W/fonts/; cp $S/vision/* $W/vision/; cp $S/art/* $W/art/
$B $S/js/main.js --bundle --minify --format=iife --target=chrome95 --outfile=$W/game.js --log-level=warning
$B $S/js/worker.js --bundle --minify --format=iife --target=chrome95 --define:import.meta.url='""' --outfile=$W/worker.js --log-level=warning
# Google's tracker tries to send usage statistics home. Handbow sends nothing, so that address is taken out.
sed -i 's#https://odml.pa.googleapis.com/v1/log#data:,#g' $W/worker.js; if grep -q "pa.googleapis" $W/worker.js; then echo "statistics address still there"; exit 1; fi
