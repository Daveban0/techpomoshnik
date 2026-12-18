#!/usr/bin/env bash
set -euo pipefail
app_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
classes="$(mktemp -d)"
trap 'rm -rf "$classes"' EXIT
javac -encoding UTF-8 -d "$classes" \
  "$app_dir/app/src/main/java/no/techpomoshnik/app/BackupDocumentCodec.java" \
  "$app_dir/BackupDocumentCodecTest.java" \
  "$app_dir/app/src/main/java/no/techpomoshnik/app/LocalFileReport.java" \
  "$app_dir/LocalFileReportTest.java" \
  "$app_dir/app/src/main/java/no/techpomoshnik/app/MediaCapturePolicy.java" \
  "$app_dir/MediaCapturePolicyTest.java"
java -cp "$classes" no.techpomoshnik.app.BackupDocumentCodecTest
java -cp "$classes" no.techpomoshnik.app.LocalFileReportTest
java -cp "$classes" no.techpomoshnik.app.MediaCapturePolicyTest
