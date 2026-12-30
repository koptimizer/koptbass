import * as C from '../content.js?v=261230142932';
const $ = id => document.getElementById(id);
// 탭 이름, 마크다운 쓰는 법
const TABS = {
  schedule: ['일정', `<p>한 줄에 일정 하나씩, 칸은 | 로 나눕니다.</p>
<pre>- 날짜 시작-끝 | 종류 | 공연 이름 | 장소 | w/ 연주자 | 링크</pre>
<p>종류는 아래 다섯 가지 중 하나를 그대로 적습니다.</p>
<ul class="kindlist">${C.KINDS.map(k => `<li>${C.icon(k)}${k}</li>`).join('')}</ul>
<ul><li>날짜는 2027-01-09처럼 숫자를 모두 채우고, 시간은 24시간제로 적습니다.</li><li>시간, 장소, 연주자, 링크는 빼도 됩니다. 외부일정은 이름도 뺄 수 있어요.</li><li>장소 없이 연주자를 적을 때는 장소 칸을 비워 둡니다: 공연 이름 | | w/ 연주자</li><li>하루 최대 ${C.MAX}개이고, 순서는 날짜대로 자동 정리됩니다.</li></ul>`],
  photos: ['사진', `<p>한 줄에 사진 하나씩, 위에서부터 차례로 나옵니다.</p>
<pre>- images/photos/파일.jpg | 45% | images/originals/파일.jpg</pre>
<p>숫자는 사진의 어느 높이를 보여줄지입니다. 0%가 맨 위, 100%가 맨 아래예요. 마지막 칸은 홈페이지 맨 아래에서 내려받는 원본이고, 빼면 앞의 사진이 그대로 쓰입니다.</p>`],
  profile: ['소개', `<pre>---
name: 이름
alias: 활동명
role: 한 줄 소개
---
소개글

빈 줄을 넣으면 문단이 나뉩니다.</pre>`],
  career: ['약력', `<pre>## 2026
연주/웨딩/행사 총 **206건**

- 공연 이름
- 공연 이름</pre>
<p>연도는 ## 뒤에, 항목은 - 뒤에 적습니다. 위에 적은 연도부터 나오고, 맨 위 연도만 펼쳐져 있어요. **글자**는 굵게 나옵니다.</p>`],
  albums: ['음반', `<pre>## 곡 제목
작곡가 / 앨범명 (싱글이면 싱글)
콘트라베이스로 참여 / 2026.04.29
[Spotify](https://주소) [YouTube](https://주소)
![](커버 이미지 주소)</pre>
<p>위에 적은 곡부터 나옵니다. 커버 줄을 빼면 유튜브 영상의 썸네일을 씁니다.</p>`],
  videos: ['영상', `<p>한 줄에 영상 하나씩 적습니다. 설명은 빼도 됩니다.</p>
<pre>- [영상 제목](https://youtu.be/영상주소) 설명</pre>
<p>위에서부터 6개가 먼저 보이고, 나머지는 더 보기를 누르면 나옵니다.</p>`],
  venues: ['공연장', `<pre>## 공연장 이름 (동네)
주소: 서울 용산구 이태원로27가길 54-6 1층
위치: 37.53514, 126.99211
인스타: 아이디
홈페이지: https://주소
시간: 영업 매일 18:00-24:00, 공연 금·토 21:30
관람비: 10,000~20,000원
사진: images/venues/파일1.jpg, images/venues/파일2.jpg

코멘트를 자유롭게 적습니다.</pre>
<p>이름 말고는 모두 빼도 됩니다. 위치가 있어야 지도에 핀이 나와요. 위에 적은 곳부터 목록에 나옵니다.</p>`],
  links: ['연락처', `<pre>- [Instagram](https://www.instagram.com/아이디) 표시할 글
- 카카오톡: 아이디</pre>
<p>주소 없이 이름: 내용으로 적으면, 눌렀을 때 내용이 복사됩니다.</p>`],
};
const store = { get: k => { try { return JSON.parse(localStorage.getItem('kopt-' + k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('kopt-' + k) : localStorage.setItem('kopt-' + k, JSON.stringify(v)); } catch {} } };
let conn = store.get('conn'), cur = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'schedule', editing = null, busy = false;
const docs = {}; // name → { base, text, sha }
const say = t => $('status').textContent = t;
const dirty = n => docs[n] && docs[n].text !== docs[n].base;

/* GitHub */
const ERR = { 401: '토큰이 맞지 않거나 만료됐어요. 연결 설정에서 새 토큰을 넣어 주세요.', 403: '이 토큰에 쓰기 권한이 없어요. Contents 권한을 Read and write로 바꿔 주세요.', 404: '저장소를 찾지 못했어요. 이름과 토큰의 저장소 선택을 확인해 주세요.' };
async function gh(path, opt = {}, c = conn) {
  let r;
  try { r = await fetch(`https://api.github.com/repos/${c.repo}${path}`, { cache: 'no-store', ...opt, headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json' } }); }
  catch { throw Object.assign(new Error('GitHub에 연결하지 못했어요. 인터넷을 확인해 주세요.'), { status: 0 }); }
  if (!r.ok) throw Object.assign(new Error(ERR[r.status] || `GitHub 오류 (${r.status})`), { status: r.status });
  return r.json();
}
const enc = s => { let b = ''; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const at = p => `/contents/${p}?ref=${encodeURIComponent(conn.branch)}`;
const write = (path, content, sha, message) => gh(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content, branch: conn.branch, ...(sha && { sha }) }) });
async function remote(n) {
  if (!conn) { const r = await fetch(`../content/${n}.md`, { cache: 'no-cache' }); if (!r.ok) throw new Error('내용을 불러오지 못했어요.'); return { text: await r.text() }; }
  try { const f = await gh(at(`content/${n}.md`)); return { text: dec(f.content), sha: f.sha }; }
  catch (e) { if (e.status === 404) return { text: '' }; throw e; }
}

/* 불러오기: 저장 안 된 수정은 이 기기에 남겨 뒀다가 되살림 */
async function open(n) {
  cur = n; editing = null; paintTabs(); $('work').hidden = true;
  if (!docs[n]) {
    say('불러오는 중');
    try {
      const { text, sha } = await remote(n), d = store.get('draft-' + n);
      docs[n] = { base: text, text: d ? d.text : text, sha, moved: !!d && d.base !== text && d.text !== text };
    } catch (e) { if (cur === n) say(e.message); return; }
  }
  if (cur !== n) return;
  $('work').hidden = false; $('text').value = docs[n].text; $('help').innerHTML = TABS[n][1];
  $('add').hidden = $('calbox').hidden = n !== 'schedule'; $('photo').hidden = n !== 'photos'; $('venue').hidden = n !== 'venues'; const own = ['schedule', 'photos', 'venues'].includes(n);
  $('previewbox').hidden = own && n !== 'venues'; $('raw').open = !own; $('raw').classList.toggle('only', !own);
  resetForm(); paint(); if (n === 'venues') showVenue(+$('vpick').value || 0);
}
function change(text) { const d = docs[cur]; d.text = text; store.set('draft-' + cur, dirty(cur) ? { text, base: d.base } : null); paint(); }

/* 달력: 날짜를 누르면 아래에 그날 일정이 뜨고, 입력칸의 날짜도 채워짐 */
const events = () => C.parseSchedule(docs.schedule?.text || '').events;
const cal = C.calendar({
  get: events, anyDay: true,
  item: e => `<li class="ev${e.date < C.today() ? ' old' : ''}"><div><div class="t">${C.dateText(e.date)} ${C.timeText(e)}</div><b>${C.icon(e.kind)}${C.esc(e.title || e.kind)}</b><div class="t">${C.esc(C.whatText(e))}</div><div class="t with">${C.esc(e.members)}</div>${e.link ? `<div class="t">${C.esc(e.link)}</div>` : ''}</div><div class="do">${[['edit', '수정'], ['copy', '복사'], ['del', '삭제']].map(([a, l]) => `<button type="button" data-a="${a}" data-i="${index(e)}">${l}</button>`).join('')}</div></li>`,
  foot: (d, list) => list.length < C.MAX ? `<li><button type="button" class="btn" data-new="${d}">이 날에 일정 추가</button></li>` : `<li class="empty">하루 최대 ${C.MAX}개를 모두 채웠어요.</li>`,
  onPick: d => { if (d && editing == null) { $('date').value = d; $('date').setCustomValidity(''); } },
});
// 같은 내용의 일정이 있어도 헷갈리지 않게 순번으로 찾기
function index(e) { const k = JSON.stringify(e); return events().findIndex(x => JSON.stringify(x) === k); }

// 방금 올린 사진은 홈페이지에 반영되기 전이라 GitHub 원본이나 이 기기의 사본으로 보여 줌
const fresh = {};
const photoSrc = p => fresh[p] || (conn && !/^https?:/.test(p) ? `https://raw.githubusercontent.com/${conn.repo}/${conn.branch}/${p}` : C.photoURL(p));

/* 화면 */
function paintTabs() { $('tabs').innerHTML = Object.entries(TABS).map(([n, [t]]) => `<button data-n="${n}" aria-pressed="${n === cur}">${t}${dirty(n) ? ' •' : ''}</button>`).join(''); }
function paint() {
  paintTabs(); const t = docs[cur].text, d = dirty(cur);
  if (cur === 'schedule') {
    const ev = C.parseSchedule(t).events;
    cal.draw();
    for (const [id, k] of [['places', 'place'], ['lineups', 'members']]) $(id).innerHTML = [...new Set(ev.map(e => e[k]).filter(Boolean))].map(p => `<option value="${C.esc(p)}">`).join('');
  } else if (cur === 'photos') {
    const a = C.parsePhotos(t);
    $('thumbs').innerHTML = a.map((p, i) => `<li><img src="${C.esc(photoSrc(p.path))}" alt="사진 ${i + 1}" style="object-position:50% ${p.pos}%"><label>보이는 높이<input type="range" min="0" max="100" step="5" value="${p.pos}" data-pos="${i}"></label><div><button type="button" data-m="up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="앞으로">←</button><button type="button" data-m="del" data-i="${i}" ${a.length > 1 ? '' : 'disabled'}>빼기</button><button type="button" data-m="down" data-i="${i}" ${i < a.length - 1 ? '' : 'disabled'} aria-label="뒤로">→</button></div><button type="button" class="orig" data-orig="${i}">원본 ${p.orig ? '바꾸기' : '올리기'}</button></li>`).join('');
  } else if (cur === 'profile') { const p = C.parseProfile(t); $('preview').innerHTML = C.profileHTML(p) + C.bioHTML(p); }
  else $('preview').innerHTML = { career: C.careerHTML, albums: C.albumsHTML, venues: x => `<ul class="venues">${C.parseVenues(x).map(v => `<li>${C.venueHTML(v, null, photoSrc)}</li>`).join('')}</ul>`, videos: x => `<div class="videos">${C.videosHTML(x)}</div>`, links: x => `<ul class="links">${C.linksHTML(x)}</ul>` }[cur](t);
  if (cur === 'venues') venuePicks();
  const full = cur === 'schedule' && C.crowded(C.parseSchedule(t).events);
  $('save').disabled = !d || busy || !!full; $('undo').hidden = !d;
  $('save').textContent = docs[cur].moved && conn ? '덮어쓰기' : '저장';
  say(full ? `${C.dateText(full)} 공연이 ${C.MAX}개를 넘어요. 줄여야 저장할 수 있어요.` : !conn ? '둘러보기 상태예요. 저장하려면 연결 설정을 먼저 해 주세요.' : docs[cur].moved && d ? '다른 곳에서 먼저 수정된 내용이 있어요. 되돌리기를 누르면 최신 내용을 봅니다.' : d ? '저장하지 않은 수정이 있어요.' : '');
}

/* 일정 입력 */
const two = n => String(n).padStart(2, '0');
const opts = (n, step, unit) => Array.from({ length: n }, (_, i) => `<option value="${two(i * step)}">${two(i * step)}${unit}</option>`).join('');
for (const k of ['time', 'end']) {
  $(k + 'H').innerHTML = '<option value="">없음</option>' + opts(25, 1, '시'); $(k + 'M').innerHTML = opts(12, 5, '분');
  for (const p of ['H', 'M']) $(k + p).onchange = () => {
    if (k === 'end') endTouched = true;
    else if (!endTouched) { $('endH').value = $('timeH').value; $('endM').value = $('timeM').value; } // 끝나는 시간을 건드리기 전에는 시작 시간을 따라감
    syncTime();
  };
}
// 시를 안 고르면 분도 잠그고, 24시는 24:00만 허용. 끝나는 시간만 있으면 시작 시간을 요구
function syncTime() {
  for (const k of ['time', 'end']) { const h = $(k + 'H').value, m = $(k + 'M'); m.disabled = !h || h === '24'; if (m.disabled) m.value = '00'; }
  $('timeH').required = !!$('endH').value;
}
const isTime = k => k === 'time' || k === 'end';
const read = k => !isTime(k) ? $(k).value.trim() : $(k + 'H').value && `${$(k + 'H').value}:${$(k + 'M').value}`;
function fill(k, v) {
  if (!isTime(k)) { $(k).value = v; return; }
  const [h = '', m = '00'] = v.split(':'), M = $(k + 'M');
  if (![...M.options].some(o => o.value === m)) M.add(new Option(m + '분', m)); // 5분 단위가 아닌 기존 시간
  M.value = m; $(k + 'H').value = h; syncTime();
}
const F = ['date', 'time', 'end', 'title', 'place', 'members', 'link'];
$('kinds').insertAdjacentHTML('beforeend', C.KINDS.map(k => `<label><input type="radio" name="kind" value="${k}">${C.icon(k)}${k}</label>`).join(''));
// 외부일정은 이름 없이도 등록 가능
const needTitle = () => { $('title').required = $('add').elements.kind.value !== '외부일정'; };
const setKind = k => { $('add').elements.kind.value = k; needTitle(); };
$('kinds').onchange = needTitle;
$('date').oninput = () => $('date').setCustomValidity('');
let endTouched = false;
function resetForm() { editing = null; endTouched = false; F.forEach(k => fill(k, isTime(k) ? '20:00' : '')); setKind(C.USUAL); $('date').setCustomValidity(''); $('addname').textContent = '일정 추가'; $('addbtn').textContent = '목록에 넣기'; $('cancel').hidden = true; }
$('cancel').onclick = resetForm;
$('add').onsubmit = e => {
  e.preventDefault();
  const s = C.parseSchedule(docs.schedule.text), v = Object.fromEntries(F.map(k => [k, read(k)]));
  v.kind = $('add').elements.kind.value;
  if (s.events.filter((x, i) => x.date === v.date && i !== editing).length >= C.MAX) {
    $('date').setCustomValidity(`이 날은 이미 ${C.MAX}개가 있어요. 하루 최대 ${C.MAX}개까지 넣을 수 있어요.`); return $('date').reportValidity();
  }
  if (editing != null) s.events[editing] = v; else s.events.push(v);
  if (v.end === v.time) v.end = ''; // 끝나는 시간을 안 바꿨으면 시작 시간만 표시
  resetForm(); change($('text').value = C.writeSchedule(s)); cal.show(v.date); $('calbox').scrollIntoView();
};
$('gigs').addEventListener('click', e => {
  if (e.target.dataset.new) { resetForm(); $('date').value = e.target.dataset.new; $('add').scrollIntoView(); return $('title').focus({ preventScroll: true }); }
  const { a, i } = e.target.dataset; if (!a) return;
  const s = C.parseSchedule(docs.schedule.text);
  if (a === 'del') { s.events.splice(i, 1); resetForm(); return change($('text').value = C.writeSchedule(s)); }
  endTouched = true; F.forEach(k => fill(k, s.events[i][k])); setKind(s.events[i].kind); $('date').setCustomValidity('');
  editing = a === 'edit' ? +i : null; if (a === 'copy') $('date').value = '';
  $('addname').textContent = a === 'edit' ? '일정 수정' : '일정 추가'; $('addbtn').textContent = a === 'edit' ? '수정 반영' : '목록에 넣기'; $('cancel').hidden = false;
  $('add').scrollIntoView({ block: 'start' }); $('date').focus({ preventScroll: true });
});
$('text').oninput = () => { if (editing != null) resetForm(); change($('text').value); };

/* 공연장 */
const V = ['name', 'area', 'note', 'time', 'fee', 'insta', 'web', 'address'];
let vmap, vpin, spot = null, vpics = [], vwas = '';
const vread = () => JSON.stringify([...V.map(k => $('v' + k).value.trim()), spot, vpics]);
const paintPics = () => { $('vpics').innerHTML = vpics.map((p, i) => `<div><img src="${C.esc(photoSrc(p))}" alt="사진 ${i + 1}"><button type="button" data-i="${i}">빼기</button></div>`).join(''); };
function venuePicks() {
  const s = $('vpick'), was = s.value;
  s.innerHTML = C.parseVenues(docs.venues.text).map((v, i) => `<option value="${i}">${C.esc(v.name)}${v.at ? '' : ' (위치 없음)'}${v.note ? '' : ' (코멘트 없음)'}</option>`).join('') + '<option value="-1">새 공연장 추가</option>';
  if ([...s.options].some(o => o.value === was)) s.value = was;
}
function setSpot(p, move) {
  spot = p; if (!vmap) return;
  if (vpin) { vpin.remove(); vpin = null; }
  if (p) vpin = L.marker(p, { icon: L.divIcon({ className: 'mark on', html: '<i class="pin mine"></i>' }) }).addTo(vmap);
  if (move) vmap.setView(p || C.SEOUL, p ? 16 : 11, { animate: false });
}
function showVenue(i) {
  if (!vmap) { vmap = L.map('vmap'); L.tileLayer(C.TILES, C.TILE_OPT).addTo(vmap); vmap.on('click', e => setSpot([e.latlng.lat, e.latlng.lng])); }
  const v = C.parseVenues(docs.venues.text)[i]; $('vpick').value = v ? i : -1;
  for (const k of V) $('v' + k).value = v?.[k] || '';
  vpics = [...(v?.pics || [])]; paintPics();
  $('vdel').hidden = !v; $('vput').textContent = v ? '수정 반영' : '목록에 넣기'; $('vhint').textContent = '지도를 눌러도 위치를 바꿀 수 있어요.';
  vmap.invalidateSize(); setSpot(v?.at || null, true); vwas = vread();
}
$('vpick').onchange = e => {
  if (vread() !== vwas && !confirm('반영하지 않은 수정이 있어요. 버리고 다른 공연장으로 갈까요?')) { e.target.value = e.target.dataset.now || 0; return; }
  showVenue(+e.target.value); e.target.dataset.now = e.target.value;
};
$('venue').onsubmit = e => {
  e.preventDefault(); const a = C.parseVenues(docs.venues.text), v = { at: spot, pics: vpics }; let i = +$('vpick').value;
  for (const k of V) v[k] = $('v' + k).value.trim();
  v.name = v.name.replace(/[()]/g, ' ').trim(); v.area = v.area.replace(/[()]/g, ' ').trim(); v.note = v.note.replace(/^##/gm, '###'); // 이름 줄과 헷갈리지 않게
  if (i < 0) i = a.push(v) - 1; else a[i] = v;
  change($('text').value = C.writeVenues(a)); $('vpick').dataset.now = i; showVenue(i); say('반영했어요. 저장을 눌러야 홈페이지에 나옵니다.');
};
$('vpics').onclick = e => { if (e.target.dataset.i) { vpics.splice(+e.target.dataset.i, 1); paintPics(); } };
$('vfile').onchange = async e => {
  const files = [...e.target.files].slice(0, 2 - vpics.length), many = e.target.files.length > files.length; e.target.value = '';
  if (!conn) { $('setup').hidden = false; return $('setup').scrollIntoView(); }
  if (!files.length) return say('사진은 두 장까지예요. 먼저 한 장을 빼 주세요.');
  busy = true; $('save').disabled = $('vput').disabled = $('vpick').disabled = true; let msg = `사진을 올렸어요.${many ? ' 두 장까지만 넣었어요.' : ''} 수정 반영과 저장을 눌러야 지도에 나옵니다.`; say('사진을 올리는 중');
  try {
    for (const [i, f] of files.entries()) {
      const im = await openImage(f), k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const path = `images/venues/${Date.now().toString(36)}-${i}.jpg`, data = c.toDataURL('image/jpeg', .84);
      await write(path, data.split(',')[1], null, '공연장 사진 추가'); fresh[path] = data; vpics.push(path); paintPics();
    }
  } catch (x) { msg = x.message; }
  busy = false; $('vput').disabled = $('vpick').disabled = false; paint(); say(msg);
};
$('vdel').onclick = () => { const a = C.parseVenues(docs.venues.text); a.splice(+$('vpick').value, 1); change($('text').value = C.writeVenues(a)); $('vpick').dataset.now = 0; showVenue(0); };
$('vfind').onclick = async () => {
  const s = $('vaddress').value.trim(), q = s.match(/^.*?(?:로|길)\s*\d+(?:-\d+)?(?=\s|,|$)/)?.[0] || s; if (!q) { $('vhint').textContent = '주소를 먼저 적어 주세요.'; return $('vaddress').focus(); }
  $('vhint').textContent = '찾는 중';
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'json', limit: 1, countrycodes: 'kr', q })), [p] = r.ok ? await r.json() : [];
    if (p) setSpot([+p.lat, +p.lon], true);
    $('vhint').textContent = p ? '찾았어요. 핀이 조금 어긋나면 지도에서 정확한 곳을 눌러 주세요.' : '주소를 찾지 못했어요. 지도에서 직접 눌러 주세요.';
  } catch { $('vhint').textContent = '지금은 찾을 수 없어요. 지도에서 직접 눌러 주세요.'; }
};

/* 저장 */
$('undo').onclick = () => { store.set('draft-' + cur, null); delete docs[cur]; open(cur); };
$('save').onclick = async () => {
  if (!conn) { $('setup').hidden = false; return $('setup').scrollIntoView(); }
  const n = cur, d = docs[n], sent = d.text; busy = true; $('save').disabled = true; say('저장하는 중');
  let msg;
  try {
    const r = await write(`content/${n}.md`, enc(sent), d.sha, `${TABS[n][0]} 수정`);
    d.sha = r.content.sha; d.base = sent; d.moved = false; store.set('draft-' + n, d.text === sent ? null : { text: d.text, base: sent });
    msg = '저장했어요. 1~2분 뒤 홈페이지에 보입니다.';
  } catch (e) {
    msg = e.message;
    if (e.status === 409 || e.status === 422) try { const f = await remote(n); d.base = f.text; d.sha = f.sha; d.moved = true; msg = ''; } catch (x) { msg = x.message; }
  }
  busy = false; paint(); if (msg) say(msg);
};
/* 내려받기용 원본: 화질은 그대로 두고, 사진에 숨어 있는 촬영 위치 같은 정보만 지움 (회전 정보는 남김) */
async function cleanOriginal(f, im) {
  if (f.type === 'image/png') return [f, 'png'];
  const buf = await f.arrayBuffer(), b = new Uint8Array(buf), v = new DataView(buf);
  if (b.length < 4 || v.getUint16(0) !== 0xffd8) { // HEIC 등은 같은 크기의 JPG로
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
    return [await new Promise(r => c.toBlob(r, 'image/jpeg', .95)), 'jpg'];
  }
  const keep = []; let i = 2, turn = 1;
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    if (b[i + 1] === 0xff) { i++; continue; }
    const kind = b[i + 1], len = 2 + v.getUint16(i + 2);
    if (kind === 0xe1) { if (v.getUint32(i + 4) === 0x45786966) try { // Exif
      const s = i + 10, le = v.getUint16(s) === 0x4949, d = s + v.getUint32(s + 4, le);
      for (let k = 0, n = v.getUint16(d, le); k < n; k++) if (v.getUint16(d + 2 + k * 12, le) === 0x112) turn = v.getUint16(d + 10 + k * 12, le);
    } catch {} } else if (kind !== 0xed) keep.push(b.subarray(i, i + len));
    i += len;
  }
  const exif = turn > 1 && turn < 9 ? [new Uint8Array([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0])] : [];
  return [new Blob([b.subarray(0, 2), ...exif, ...keep, b.subarray(i)], { type: 'image/jpeg' }), 'jpg'];
}
async function openImage(f) {
  const url = URL.createObjectURL(f), im = new Image(); im.src = url;
  try { await im.decode(); } catch { throw new Error(`${f.name}: 열 수 없는 형식이에요. JPG나 PNG로 바꿔 주세요.`); } finally { URL.revokeObjectURL(url); }
  return im;
}
async function sendOriginal(f, im, name) {
  const [blob, x] = await cleanOriginal(f, im);
  if (blob.size > 25e6) throw new Error(`${f.name}: 원본이 25MB보다 커요. 조금 줄여서 올려 주세요.`);
  const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  const path = `images/originals/${name}.${x}`; await write(path, data.split(',')[1], null, '원본 사진 추가'); return path;
}
let origFor = null;
$('origfile').onchange = async e => {
  const f = e.target.files[0], path = origFor; e.target.value = ''; if (!f) return;
  busy = true; $('save').disabled = true; let msg = '원본을 올렸어요. 저장을 눌러야 홈페이지에 반영됩니다.'; say('원본을 올리는 중');
  try {
    const orig = await sendOriginal(f, await openImage(f), Date.now().toString(36)), a = C.parsePhotos(docs.photos.text), p = a.find(x => x.path === path);
    if (p) { p.orig = orig; change($('text').value = C.writePhotos(a)); }
  } catch (x) { msg = x.message; }
  busy = false; paint(); say(msg);
};
$('file').onchange = async e => {
  const files = [...e.target.files]; if (!files.length) return;
  if (!conn) { e.target.value = ''; $('setup').hidden = false; $('setup').scrollIntoView(); return; }
  busy = true; $('save').disabled = true; let msg = '사진을 올렸어요. 저장을 눌러야 홈페이지에 나옵니다.';
  for (const [i, f] of files.entries()) {
    say(`사진을 올리는 중 (${i + 1}/${files.length})`);
    try {
      const im = await openImage(f);
      const k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const name = `${Date.now().toString(36)}-${i}`, path = `images/photos/${name}.jpg`, data = c.toDataURL('image/jpeg', .86);
      const orig = await sendOriginal(f, im, name);
      await write(path, data.split(',')[1], null, '메인 사진 추가');
      fresh[path] = data; change($('text').value = docs.photos.text.replace(/\n*$/, '\n').replace(/^\n/, '') + `- ${path} | 0% | ${orig}\n`);
    } catch (x) { msg = x.message; break; }
  }
  busy = false; e.target.value = ''; paint(); say(msg);
};
$('thumbs').onclick = e => {
  if (e.target.dataset.orig && !busy) {
    if (!conn) { $('setup').hidden = false; return $('setup').scrollIntoView(); }
    origFor = C.parsePhotos(docs.photos.text)[+e.target.dataset.orig].path; return $('origfile').click();
  }
  const { m, i } = e.target.dataset; if (!m || busy) return;
  const a = C.parsePhotos(docs.photos.text), n = +i, [p] = a.splice(n, 1);
  if (m !== 'del') a.splice(n + (m === 'up' ? -1 : 1), 0, p);
  change($('text').value = C.writePhotos(a));
};
// 밀대를 움직이는 동안에는 사진만 움직이고, 놓으면 기록
$('thumbs').oninput = e => { const { pos } = e.target.dataset; if (pos) e.target.closest('li').querySelector('img').style.objectPosition = `50% ${e.target.value}%`; };
$('thumbs').onchange = e => { const { pos } = e.target.dataset; if (!pos || busy) return; const a = C.parsePhotos(docs.photos.text); a[+pos].pos = +e.target.value; change($('text').value = C.writePhotos(a)); };

/* 연결 */
const guess = () => { const h = location.hostname; if (!h.endsWith('.github.io')) return ''; const p = location.pathname.split('/')[1]; return `${h.split('.')[0]}/${p && p !== 'admin' ? p : h}`; };
$('repo').value = conn?.repo || guess();
$('gear').onclick = () => $('setup').hidden = !$('setup').hidden;
$('setup').onsubmit = async e => {
  e.preventDefault(); const c = { repo: $('repo').value.trim().replace(/^https:\/\/github\.com\/|\.git$|\/$/g, ''), token: $('token').value.trim() };
  say('연결하는 중');
  try { c.branch = (await gh('', {}, c)).default_branch; } catch (x) { return say(x.message); }
  conn = c; store.set('conn', c); $('token').value = ''; $('setup').hidden = true;
  for (const n in docs) delete docs[n]; await open(cur);
};
$('off').onclick = () => { conn = null; store.set('conn', null); $('token').value = ''; for (const n in docs) delete docs[n]; open(cur); };
$('tabs').onclick = e => { const n = e.target.dataset.n; if (n && !busy) open(n); };
C.wire($('preview'));
$('setup').hidden = !!conn;
open(cur);
// 입력하던 내용이 있으면 새로 열지 않음 (저장 안 한 마크다운은 이 기기에 남아 있음)
C.freshen(() => !busy && editing == null && (cur !== 'venues' || vread() === vwas) && !['title', 'place', 'members', 'link', 'token'].some(k => $(k).value));
