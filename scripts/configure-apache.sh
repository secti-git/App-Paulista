#!/usr/bin/env bash
set -euo pipefail

if [[ ${EUID} -ne 0 ]]; then
    echo 'Execute com sudo: sudo bash scripts/configure-apache.sh' >&2
    exit 1
fi

project_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
site_name=app.paulista.pe.gov.br.conf
source_file="$project_dir/deploy/apache/$site_name"
target_file="/etc/apache2/sites-available/$site_name"

if ! command -v apache2ctl >/dev/null 2>&1; then
    apt-get update
    apt-get install -y apache2
fi

backup_file=''
if [[ -f "$target_file" ]]; then
    backup_file=$(mktemp "${target_file}.backup.XXXXXXXX")
    cp -p -- "$target_file" "$backup_file"
fi
was_enabled=false
if [[ -e "/etc/apache2/sites-enabled/$site_name" ]]; then
    was_enabled=true
fi

a2enmod proxy proxy_http
install -m 0644 -- "$source_file" "$target_file"
a2ensite "$site_name"

if ! apache2ctl configtest; then
    if [[ "$was_enabled" == false ]]; then
        a2dissite "$site_name"
    fi
    if [[ -n "$backup_file" ]]; then
        cp -p -- "$backup_file" "$target_file"
    else
        rm -- "$target_file"
    fi
    echo 'Configuração inválida; o site anterior foi preservado e o Apache não foi recarregado.' >&2
    exit 1
fi

systemctl enable apache2
systemctl reload-or-restart apache2
systemctl is-active apache2
echo 'Proxy HTTP ativado: app.paulista.pe.gov.br → frontend :5173; /api e /uploads → backend :5174.'
