#!/usr/bin/env sh
set -eu

php artisan config:clear
php artisan config:cache
php artisan route:cache

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    php artisan migrate --force
fi

if [ "${RUN_SEED:-false}" = "true" ]; then
    php artisan db:seed --force
fi

if [ "${RUN_QUEUE_WORKER:-false}" = "true" ]; then
    php artisan queue:work --tries=2 --sleep=3 --timeout=120 &
fi

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"
