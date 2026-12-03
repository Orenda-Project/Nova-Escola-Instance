#!/usr/bin/env bash
# Build step of the dashboard + portal Railway service
# (config: infrastructure/railway/dashboard-portal.railway.json, root = repo root).
#
# The dashboard serves the teacher portal's API AND the built portal app from
# dashboard/portal-frontend/dist (dashboard/index.js, "TEACHER PORTAL FRONTEND
# SERVING"). Build-time portal settings come from the service's variables:
#   VITE_FORCED_LANGUAGE=pt-BR  the portal always in that language
#   VITE_PORTAL_ONLY=true       "/" opens the portal, no marketing landing
set -euo pipefail
cd "$(dirname "$0")/../.."

echo "[build] portal (React/Vite)"
(cd portal && npm ci && npm run build)

echo "[build] copy portal into dashboard/portal-frontend/dist"
rm -rf dashboard/portal-frontend/dist
cp -r portal/dist dashboard/portal-frontend/dist

echo "[build] dashboard dependencies"
(cd dashboard && npm ci --omit=dev)
