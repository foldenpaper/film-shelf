#!/bin/bash
# 测试、构建并发布到 aliyun；新文件传完才切换，上一版留在 dist.old
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run typecheck
npm run build
node deploy/compress.mjs

DIR=.local/share/film-shelf
ssh aliyun "umask 077; mkdir -p $DIR && rm -rf $DIR/dist.new && mkdir $DIR/dist.new"
COPYFILE_DISABLE=1 tar --no-xattrs --exclude .DS_Store -czf - -C dist . | ssh aliyun "tar -xzf - -C $DIR/dist.new"
COPYFILE_DISABLE=1 tar --no-xattrs -czf - -C deploy server.py film-shelf.service | ssh aliyun "tar -xzf - -C $DIR"
ssh aliyun "set -e; cd $DIR
  rm -rf dist.old; if [ -d dist ]; then mv dist dist.old; fi; mv dist.new dist
  sudo install -o root -g root -m 644 film-shelf.service /etc/systemd/system/film-shelf.service
  sudo systemctl daemon-reload
  sudo systemctl enable film-shelf.service
  sudo systemctl restart film-shelf.service
  sleep 1; curl -fsS -o /dev/null -w '网站返回 %{http_code}\n' http://127.0.0.1:8770/"
