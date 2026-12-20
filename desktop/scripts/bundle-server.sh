#!/usr/bin/env bash
# Assembles desktop/src-tauri/server/, the programs the "Serveur" role runs on
# the DRI laptop: PostgreSQL, a trimmed Java runtime, the API jar, Node and the
# standalone web build. Runs on the Windows release runner (Git Bash).
#
# Needs: BACKEND_DIR (a built nimba_app checkout), PG_ZIP_URL (EDB's Windows
# x86-64 binaries zip), JAVA_HOME (JDK 25), node on PATH. Optional: PG_SHA256.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
web_root="$(cd "$here/../.." && pwd)"
out="$here/../src-tauri/server"
work="$(mktemp -d)"

rm -rf "$out"
mkdir -p "$out/api" "$out/node" "$out/web"

echo "== PostgreSQL"
curl -fsSL --retry 3 -o "$work/pgsql.zip" "$PG_ZIP_URL"
actual="$(sha256sum "$work/pgsql.zip" | cut -d' ' -f1)"
echo "pgsql.zip sha256: $actual"
if [ -n "${PG_SHA256:-}" ] && [ "$actual" != "$PG_SHA256" ]; then
  echo "::error::The PostgreSQL archive does not match PG_SHA256."
  exit 1
fi
7z x -y -o"$work" "$work/pgsql.zip" > /dev/null
mkdir -p "$out/pgsql"
for part in bin lib share; do
  cp -r "$work/pgsql/$part" "$out/pgsql/"
done
# PostgreSQL needs the Visual C++ runtime; ship it next to the programs so a
# laptop without the redistributable still starts the database.
for dll in vcruntime140.dll vcruntime140_1.dll msvcp140.dll; do
  [ -f "$out/pgsql/bin/$dll" ] || cp "/c/Windows/System32/$dll" "$out/pgsql/bin/"
done

echo "== Java runtime"
"$JAVA_HOME/bin/jlink" \
  --add-modules "$(tr -d '[:space:]' < "$here/jre-modules.txt")" \
  --strip-debug --no-header-files --no-man-pages --compress=zip-6 \
  --output "$out/jre"

echo "== API"
jar="$(find "$BACKEND_DIR/build/libs" -name '*.jar' ! -name '*-plain.jar' | head -1)"
cp "$jar" "$out/api/nimba-app.jar"

echo "== Node"
cp "$(command -v node)" "$out/node/node.exe"

echo "== Web"
cp -r "$web_root/.next/standalone/." "$out/web/"
mkdir -p "$out/web/.next"
cp -r "$web_root/.next/static" "$out/web/.next/static"
cp -r "$web_root/public" "$out/web/public"

for program in pgsql/bin/initdb.exe pgsql/bin/createdb.exe pgsql/bin/pg_ctl.exe pgsql/bin/pg_dump.exe pgsql/bin/pg_restore.exe \
  jre/bin/java.exe api/nimba-app.jar node/node.exe web/server.js; do
  [ -f "$out/$program" ] || { echo "::error::Missing $program in the server bundle."; exit 1; }
done
du -sh "$out"/*
rm -rf "$work"
