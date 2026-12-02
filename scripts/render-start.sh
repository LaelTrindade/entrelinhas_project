#!/bin/sh
set -eu

# Free não oferece preDeployCommand; migrations idempotentes precedem o servidor.
python apps/api/manage.py check --deploy --fail-level WARNING
python apps/api/manage.py prepare_database
python apps/api/manage.py migrate --noinput
python apps/api/manage.py check_database
exec gunicorn --chdir apps/api config.wsgi:application \
    --bind "0.0.0.0:${PORT:-10000}" --workers 1 --threads 4 \
    --timeout 120 --access-logfile - --error-logfile -
