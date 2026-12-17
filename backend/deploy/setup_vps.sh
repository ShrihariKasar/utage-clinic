#!/usr/bin/env bash
set -e

cd /home/utagehealthcare/backend
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

if [ ! -f .env ]; then
  cp .env.example .env
fi

set -a
source .env
set +a

.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py collectstatic --noinput

cp deploy/utage-backend.service /etc/systemd/system/utage-backend.service
systemctl daemon-reload
systemctl enable utage-backend
systemctl restart utage-backend

cp deploy/nginx-utage-api.conf /etc/nginx/sites-available/utage-api
ln -sf /etc/nginx/sites-available/utage-api /etc/nginx/sites-enabled/utage-api
nginx -t && systemctl reload nginx

echo "Backend live on http://189-72-176-165.sslip.io/api/"
echo "Run: certbot --nginx -d 189-72-176-165.sslip.io  (to enable HTTPS)"
