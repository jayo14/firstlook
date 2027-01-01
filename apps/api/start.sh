#!/bin/bash
# Runs the API, the workers and the scheduler in one container. If any process
# ends, the container ends too, so the host restarts all of it.
set -euo pipefail

# A mounted volume belongs to root. Hand it over once, then give up root rights.
if [ "$(id -u)" = "0" ]; then
  if [ "${STORAGE_BACKEND:-local}" = "local" ]; then
    mkdir -p "${MEDIA_ROOT}"
    chown -R firstlook:firstlook "${MEDIA_ROOT}"
  fi
  # Otherwise HOME stays /root, which this user cannot read.
  export HOME=/srv
  exec setpriv --reuid=firstlook --regid=firstlook --init-groups "$0"
fi

celery -A app.worker.celery_app worker --beat --schedule="$(mktemp -d)/beat" \
  --queues=celery --hostname=main@%h --concurrency="${WORKER_CONCURRENCY:-2}" --loglevel=info &
celery -A app.worker.celery_app worker --queues=websites --hostname=websites@%h --concurrency=1 --loglevel=info &
uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --no-server-header --no-access-log \
  --timeout-graceful-shutdown 20 &

stop() {
  trap - TERM INT
  kill -TERM $(jobs -p) 2>/dev/null || true
  wait || true
}
trap 'stop; exit 0' TERM INT

code=0
wait -n || code=$?
echo "A process ended with code ${code}. Stopping the container." >&2
stop
exit 1
