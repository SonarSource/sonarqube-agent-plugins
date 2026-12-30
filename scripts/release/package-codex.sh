#!/bin/bash
set -euo pipefail

paths=(.codex-plugin/plugin.json skills/ assets/logo.png assets/logo-dark.png LICENSE)

# ZIP extractors on Windows can treat a literal backslash as a directory separator.
git ls-tree -rz HEAD -- "${paths[@]}" | while IFS= read -r -d '' entry; do
  path=${entry#*$'\t'}
  # Only package regular files. Symlinks could point outside the extracted plugin.
  case ${entry%% *} in
    100644|100755) ;;
    *) printf 'Unsafe Codex archive path: %q (not a regular file)\n' "$path" >&2; exit 1 ;;
  esac
  if [[ $path == *\\* || /$path/ == */../* || $path == *[[:cntrl:]]* ]]; then
    printf 'Unsafe Codex archive path: %q\n' "$path" >&2
    exit 1
  fi
done

# HEAD is the release PR's merge commit in the release workflow.
git archive --format=zip --output="$1" HEAD -- "${paths[@]}"
