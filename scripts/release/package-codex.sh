#!/bin/sh
set -eu

# HEAD is the release PR's merge commit in the release workflow.
git archive --format=zip --output="$1" HEAD -- \
  .codex-plugin/plugin.json skills/ assets/logo.png assets/logo-dark.png LICENSE
