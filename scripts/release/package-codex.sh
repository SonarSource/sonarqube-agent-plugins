#!/bin/bash
set -euo pipefail

# ZIP extractors on Windows can treat a literal backslash as a directory separator.
git ls-tree -rz --name-only HEAD -- skills/ | while IFS= read -r -d '' path; do
  if [[ $path == *\\* || /$path/ == */../* || $path == *[[:cntrl:]]* ]]; then
    printf 'Unsafe Codex archive path: %q\n' "$path" >&2
    exit 1
  fi
done

# HEAD is the release PR's merge commit in the release workflow.
git archive --format=zip --output="$1" HEAD -- \
  .codex-plugin/plugin.json skills/ assets/logo.png assets/logo-dark.png LICENSE
