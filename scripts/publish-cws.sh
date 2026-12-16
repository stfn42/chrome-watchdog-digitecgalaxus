#!/usr/bin/env bash
# Upload a packaged ZIP to the Chrome Web Store and submit it for review,
# using the Chrome Web Store API v2.
#
# Usage: scripts/publish-cws.sh dist/<name>.zip
#
# Environment:
#   CWS_ACCESS_TOKEN  OAuth access token with the chromewebstore scope
#   CWS_PUBLISHER_ID  publisher ID from the Developer Dashboard (Account page)
#   CWS_EXTENSION_ID  the item ID of the extension
#   CWS_PUBLISH_TYPE  optional: DEFAULT_PUBLISH (go live once approved, the
#                     default) or STAGED_PUBLISH (wait for a manual publish)
set -euo pipefail

zip=${1:?usage: $0 <zip>}
: "${CWS_ACCESS_TOKEN:?}" "${CWS_PUBLISHER_ID:?}" "${CWS_EXTENSION_ID:?}"
publish_type=${CWS_PUBLISH_TYPE:-DEFAULT_PUBLISH}

api="https://chromewebstore.googleapis.com"
item="publishers/${CWS_PUBLISHER_ID}/items/${CWS_EXTENSION_ID}"

call() {
  curl --fail-with-body -sS -H "Authorization: Bearer ${CWS_ACCESS_TOKEN}" "$@"
}

echo "Uploading ${zip}"
resp=$(call -X POST -H "Content-Type: application/zip" --data-binary "@${zip}" \
  "${api}/upload/v2/${item}:upload")
echo "$resp"
state=$(jq -r '.uploadState' <<<"$resp")

# Large packages are processed asynchronously; poll until it settles.
for _ in $(seq 1 30); do
  [ "$state" = "IN_PROGRESS" ] || break
  sleep 10
  state=$(call "${api}/v2/${item}:fetchStatus" | jq -r '.lastAsyncUploadState')
  echo "Upload state: ${state}"
done

if [ "$state" != "SUCCEEDED" ]; then
  echo "Upload did not succeed (state: ${state})" >&2
  exit 1
fi

echo "Submitting for review (${publish_type})"
call -X POST -H "Content-Type: application/json" \
  -d "{\"publishType\":\"${publish_type}\"}" \
  "${api}/v2/${item}:publish"
echo

echo "Current status:"
call "${api}/v2/${item}:fetchStatus" \
  | jq '{submitted: .submittedItemRevisionStatus, published: .publishedItemRevisionStatus}'
