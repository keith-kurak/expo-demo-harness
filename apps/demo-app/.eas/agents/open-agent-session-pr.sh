#!/usr/bin/env bash
# The `open_pr` job of .eas/workflows/issue-to-pr.yml. Gets the
# patch and summary that the Agent Session uploaded from its sandbox, applies
# the patch to a clone of the default branch, and opens a pull request.
set -euo pipefail

: "${ISSUE_NUMBER:?No issue number.}"
: "${CHANGE_TGZ:?No change artifact. The agent did not upload it.}"
: "${GITHUB_TOKEN:?GITHUB_TOKEN is not set. Add it to the preview environment.}"
: "${GITHUB_REPOSITORY:?The run has no GitHub repository. Link the project to GitHub.}"
case "$GITHUB_REPOSITORY" in */*) ;; *) GITHUB_REPOSITORY="${GITHUB_REPOSITORY_OWNER:?}/$GITHUB_REPOSITORY" ;; esac
export GITHUB_REPOSITORY

PROJECT_DIR=$(pwd)
APP_PATH=$(git rev-parse --show-prefix)
OUTPUT_DIR=/tmp/agent-session-change
WORK_DIR=/tmp/agent-session-clone
BRANCH="agent-session/issue-$ISSUE_NUMBER"
GITHUB_HELPER="$PROJECT_DIR/.eas/agents/github.mjs"
PUSH_URL="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"

comment() {
  printf '## Issue to PR (Agent Session)\n\n%s\n' "$1" > /tmp/comment.md
  if [ -s "$OUTPUT_DIR/agent-output/summary.md" ]; then
    printf '\n' >> /tmp/comment.md
    cat "$OUTPUT_DIR/agent-output/summary.md" >> /tmp/comment.md
  fi
  node "$GITHUB_HELPER" comment "$ISSUE_NUMBER" /tmp/comment.md
}

mkdir -p "$OUTPUT_DIR"
cp "$CHANGE_TGZ" "$OUTPUT_DIR/change.tgz"
# The artifact comes from the agent: extract only the two expected files
tar -xzf "$OUTPUT_DIR/change.tgz" -C "$OUTPUT_DIR" --no-same-owner \
  agent-output/summary.md agent-output/change.patch
PATCH="$OUTPUT_DIR/agent-output/change.patch"

if [ ! -s "$PATCH" ]; then
  comment "The agent did not change any file."
  exit 1
fi

BASE_BRANCH=${BASE_BRANCH:-}
if [ -n "$BASE_BRANCH" ]; then
  git clone --depth 1 --branch "$BASE_BRANCH" "$PUSH_URL" "$WORK_DIR"
else
  git clone --depth 1 "$PUSH_URL" "$WORK_DIR"
fi
export BASE_BRANCH
git -C "$WORK_DIR" remote set-url origin "https://github.com/${GITHUB_REPOSITORY}.git"
if ! git -C "$WORK_DIR" apply --index --whitespace=nowarn "$PATCH"; then
  comment "The agent's change does not apply to the base branch. Comment /agent again to retry."
  exit 1
fi

if [ -n "$(git -C "$WORK_DIR" status --porcelain -- "${APP_PATH}.eas" .github)" ]; then
  echo "The agent changed files in .eas or .github. The job does not open a pull request." >&2
  exit 1
fi

SUMMARY="$OUTPUT_DIR/agent-output/summary.md"
TITLE=$(head -n 1 "$SUMMARY" 2> /dev/null || true)
TITLE=${TITLE:-"Change for issue #$ISSUE_NUMBER"}
{
  tail -n +2 "$SUMMARY" 2> /dev/null || true
  printf '\n\nMade by a managed Agent Session (`issue-to-pr.yml`). The `agent-verify` label starts agent verification on an iPhone and an iPhone Duo (`pr-verify.yml`).\n'
  printf '\nCloses #%s\n' "$ISSUE_NUMBER"
} > /tmp/pull-request.md

cd "$WORK_DIR"
AUTHOR_EMAIL=$(node "$GITHUB_HELPER" author-email)
git checkout -b "$BRANCH"
git -c user.name="Expo agent" -c user.email="$AUTHOR_EMAIL" commit -m "$TITLE"
git push --force "$PUSH_URL" "HEAD:refs/heads/$BRANCH"
PR_URL=$(node "$GITHUB_HELPER" open-pull-request "$BRANCH" "$TITLE" /tmp/pull-request.md)

# No person has tried an agent's PR yet, so ask for the agent review at once.
node "$GITHUB_HELPER" copy-demo-labels "$ISSUE_NUMBER" "${PR_URL##*/}"
node "$GITHUB_HELPER" add-label "${PR_URL##*/}" agent-verify
# In the release loop, the fix merges and ships when both agents pass.
if [ "$BASE_BRANCH" = main-demo-release-loop ]; then
  node "$GITHUB_HELPER" add-label "${PR_URL##*/}" auto-merge
fi

printf '## Issue to PR (Agent Session)\n\nThe agent opened %s.\n' "$PR_URL" > /tmp/comment.md
node "$GITHUB_HELPER" comment "$ISSUE_NUMBER" /tmp/comment.md
