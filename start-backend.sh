#!/bin/bash

# Backend sunucusunu başlat
echo "🚀 Backend sunucusu başlatılıyor..."
cd "$(dirname "$0")"
node server/index.cjs
