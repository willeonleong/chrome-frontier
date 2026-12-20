#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."
echo "Launching CHROME FRONTIER at http://127.0.0.1:5173 ..."
npm run dev
