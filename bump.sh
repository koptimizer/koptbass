#!/bin/sh
# 코드(js, css)를 고친 뒤 올리기 전에 실행: 방문자 브라우저가 예전 파일을 섞어 쓰지 않도록 주소 뒤 번호를 바꿈
cd "$(dirname "$0")" && v=$(date +%y%m%d%H%M%S)
sed -i -E "s#((site|admin|map)\.css|(main|admin|content|map)\.js)(\?v=[0-9]+)?(['\"])#\1?v=$v\5#g" index.html admin/index.html main.js admin/admin.js map/index.html map/map.js
