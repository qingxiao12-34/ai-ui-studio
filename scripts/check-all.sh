#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "==> Frontend typecheck"
npx tsc --noEmit

echo "==> Frontend unit tests"
npm run test

echo "==> Frontend production build"
npm run build

echo "==> Backend tests"
cd backend
mvn clean test

echo "All checks passed."
