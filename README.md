# 고광종 (Kopt) 홈페이지

- `index.html`: 홈페이지
- `admin/`: 일정과 글을 고치는 관리 페이지 (`내주소/admin/`)
- `map/`: 서울 재즈 공연장 지도 (내용은 `content/venues.md`)
- `content/*.md`: 홈페이지에 나오는 모든 내용

## 처음 올리기
1. GitHub에 공개(public) 저장소를 만들고 이 폴더의 파일을 모두 올립니다. `.nojekyll`도 꼭 포함해 주세요.
2. 저장소 Settings → Pages → Deploy from a branch → `main`, `/ (root)`를 고릅니다.
3. `내주소/admin/`을 열어 화면 안내대로 토큰을 연결합니다.

## 내 도메인 연결
1. 저장소 Settings → Pages → Custom domain에 도메인을 입력합니다.
2. 도메인 산 곳의 DNS에서 `www`는 CNAME `아이디.github.io`로, 루트 도메인은 A 레코드 `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`으로 연결합니다.
3. 인증서가 발급되면 Enforce HTTPS를 켭니다.

## 코드를 고칠 때
js나 css를 고친 뒤에는 `./bump.sh`를 실행하고 올립니다. 방문자 브라우저에 예전 파일이 남지 않게 합니다.
