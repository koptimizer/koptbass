// 마크다운을 읽어 화면으로 바꾸는 부분. 홈페이지와 관리 페이지가 함께 씁니다.
import { marked } from './vendor/marked.esm.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safe = u => /^(https?:|mailto:|tel:)/i.test(u) || !/^[^/]*:/.test(u) ? u : '#';
const ext = 'target="_blank" rel="noopener"';
const md = s => marked.parse(s || '');
const inline = s => marked.parseInline(s || '');

// 브라우저에 예전 화면이 남아 있으면 새 화면으로 다시 열기. 열 때와 다시 돌아왔을 때 확인
export function freshen(ok = () => true) {
  const mine = new URL(import.meta.url).search;
  const check = async () => {
    try {
      const v = (await (await fetch(location.pathname, { cache: 'no-store' })).text()).match(/\.js(\?v=\d+)/)?.[1];
      if (!v || v === mine || sessionStorage.getItem('kopt-v') === v || !ok()) return;
      sessionStorage.setItem('kopt-v', v); location.reload(); // 같은 버전으로는 한 번만
    } catch {}
  };
  check(); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}

// 오늘 날짜는 보는 사람 위치와 상관없이 한국 기준
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
const utc = d => Date.parse(d + 'T00:00:00Z');
export const dday = d => Math.round((utc(d) - utc(today())) / 864e5);
export const ddayText = d => { const n = dday(d); return n === 0 ? 'D-Day' : n > 0 ? `D-${n}` : ''; };
export const dateText = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${'일월화수목금토'[new Date(utc(d)).getUTCDay()]}`;

/* 일정: - 2026-12-31 20:00-22:00 | 연주(리더) | 제목 | 장소 | w/ 연주자 | 링크   (종류를 빼면 연주(사이드맨)) */
export const MAX = 3; // 하루 최대 공연 수
const NOTE = '<path d="M8 2.5 21 0v16.2a4 3.4 0 1 1-3-3.3V6.2L11 7.6v11.6a4 3.4 0 1 1-3-3.3z"/>';
const ICON = {
  '연주(리더)': NOTE,
  '연주(사이드맨)': NOTE,
  웨딩: '<g fill="none" stroke="currentColor" stroke-width="2.8"><circle cx="8" cy="15.5" r="6.2"/><circle cx="16" cy="15.5" r="6.2"/></g><path d="M8 7.5 4.5 3 6.5.5h3l2 2.5z"/>',
  행사: '<path d="M3 1h3v22H3zM7.5 2.5H22L17.5 8.5 22 14.5H7.5z"/>',
  외부일정: '<rect x="3" y="3" width="18" height="18" rx="2.5"/>',
};
export const KINDS = Object.keys(ICON);
export const USUAL = '연주(사이드맨)'; // 종류를 안 고르면 이것
// 직접 적을 때 띄어쓰기나 줄임말도 알아듣기. 긱, 연주는 예전 이름
const kindName = s => { const k = (s || '').replace(/\s/g, ''); return { 긱: USUAL, 연주: USUAL, 사이드맨: USUAL, 리더: '연주(리더)' }[k] || (KINDS.includes(k) ? k : s); };
export const icon = k => `<svg class="k k${KINDS.indexOf(k)}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
export const crowded = events => events.find(e => events.filter(x => x.date === e.date).length > MAX)?.date;
const EVENT = /^\s*[-*]\s*(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2})(?:\s*[-~–]\s*(\d{1,2}:\d{2}))?)?\s*\|(.*)$/;
const hhmm = s => s ? s.padStart(5, '0') : '';
export const timeText = e => e.time + (e.end ? `–${e.end}` : '');
const realDate = d => { const t = utc(d); return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };
export const sortEvents = a => a.sort((x, y) => (x.date + (x.time || '99')).localeCompare(y.date + (y.time || '99')));
export function parseSchedule(text) {
  const events = [], rest = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(EVENT);
    if (!m || !realDate(m[1])) { if (line.trim()) rest.push(line); continue; }
    const cells = m[4].split('|').map(s => s.trim());
    cells[0] = kindName(cells[0]);
    if (cells[0] === USUAL && /^연주\((리더|사이드맨)\)$/.test(cells[1] || '')) cells.shift(); // 예전 관리 화면이 한 칸 밀어 저장한 경우
    const kind = KINDS.includes(cells[0]) ? cells.shift() : USUAL;
    const [title = '', place = '', ...more] = cells, url = s => /^https?:\/\//i.test(s);
    events.push({ date: m[1], time: hhmm(m[2]), end: hhmm(m[3]), kind, title, place, members: more.filter(s => s && !url(s)).join(', '), link: more.find(url) || '' });
  }
  return { events: sortEvents(events), rest };
}
const cell = s => (s || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
export function writeSchedule({ events, rest }) {
  const rows = sortEvents([...events]).map(e =>
    `- ${e.date}${e.time ? ' ' + e.time + (e.end ? '-' + e.end : '') : ''} | ${[e.kind, cell(e.title), cell(e.place), ...[cell(e.members), (e.link || '').trim().replace(/\|/g, '%7C')].filter(Boolean)].join(' | ')}`.replace(/( \| ?)+$/, ''));
  return [...rest, ...rows].join('\n') + '\n';
}
// 장소 앞에 @ 붙이기 (직접 @를 적었어도 하나만)
export const placeText = e => e.place ? '@ ' + e.place.replace(/^@\s*/, '') : '';
export const whatText = e => [e.title && e.kind, e.place.replace(/^@\s*/, '')].filter(Boolean).join(', ');
// venue: 공연장 지도에 있는 곳이면 그 공연장. 장소 글씨가 지도 페이지의 그 공연장으로 연결됨
const toVenue = v => `map/#${encodeURIComponent(v.name)}`;
const placeLink = (e, venue) => `${e.title ? esc(e.kind) + ', ' : ''}<a class="place" href="${toVenue(venue)}" aria-label="${esc(e.place)}, 공연장 지도에서 보기">${esc(e.place.replace(/^@\s*/, ''))}<sup aria-hidden="true">↗</sup></a>`;
export const eventHTML = (e, venue) => `<li class="gig${venue?.pics.length ? ' haspic' : ''}">
  <time datetime="${e.date}">${dateText(e.date)}${e.time ? ` <span>${timeText(e)}</span>` : ''}</time>
  <b>${icon(e.kind)}${esc(e.title || e.kind)}</b><span class="at">${venue ? placeLink(e, venue) : esc(whatText(e))}</span>${e.members ? `<span class="with">${esc(e.members)}</span>` : ''}${e.link ? `<a href="${esc(safe(e.link))}" ${ext}>예매·안내</a>` : ''}<div class="right"><em>${ddayText(e.date)}</em>${venue?.pics.length ? `<a href="${toVenue(venue)}" class="gpics" aria-label="${esc(venue.name)} 사진, 공연장 지도에서 보기">${venue.pics.map(p => `<img src="${esc(photoURL(p))}" alt="" loading="lazy">`).join('')}</a>` : ''}</div></li>`;

/* 달력과 그 아래 목록. 홈페이지와 관리 페이지가 같은 id로 함께 씁니다.
   get: 일정 배열, item: 한 건을 그리는 함수, foot: 날짜를 골랐을 때 덧붙일 내용, anyDay: 빈 날도 누를 수 있음 */
export function calendar({ get, item, foot = () => '', anyDay = false, onPick = () => {} }) {
  const $ = id => document.getElementById(id);
  let ym = today().slice(0, 7), day = null, showPast = false, limit = 3, turn = 0;
  $('legend').innerHTML = KINDS.map(k => `<span>${icon(k)}${k}</span>`).join('');
  function draw() {
    const all = get(), now = today(), coming = all.filter(e => e.date >= now), past = all.filter(e => e.date < now).reverse();
    const [y, m] = ym.split('-').map(Number), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    $('month').textContent = `${y}년 ${m}월`;
    let h = [...'일월화수목금토'].map(d => `<span>${d}</span>`).join('') + '<i></i>'.repeat(lead);
    for (let i = 1; i <= n; i++) {
      const d = `${ym}-${String(i).padStart(2, '0')}`, list = all.filter(e => e.date === d), k = list.length;
      h += `<button type="button" data-d="${d}" class="${k ? 'has' : ''}${d === now ? ' now' : ''}${d === day ? ' sel' : ''}" ${k || anyDay ? `aria-label="${i}일${k ? ', ' + list.map(e => e.kind).join(', ') : ''}" aria-pressed="${d === day}"` : 'disabled'}>${i}<span>${[...new Set(list.map(e => e.kind))].map((x, j, a) => icon(x).replace('class="', `class="${j === turn % a.length ? 'on ' : ''}`)).join('')}</span></button>`;
    }
    $('grid').innerHTML = h;
    const list = day ? all.filter(e => e.date === day) : showPast ? past : coming;
    $('listname').textContent = day ? dateText(day) : showPast ? '지난 공연' : '다가오는 공연';
    $('toggle').textContent = day ? '전체 보기' : showPast ? '다가오는 공연' : past.length ? '지난 공연' : '';
    $('gigs').innerHTML = (list.slice(0, day ? 99 : limit).map(item).join('') || `<li class="empty">${day ? '이 날은 일정이 없어요.' : '예정된 공연이 없어요.'}</li>`)
      + (!day && list.length > 3 ? `<li class="fold2">${list.length > limit ? `<button type="button" class="btn" data-more>${list.length - limit}개 더 보기</button>` : ''}${limit > 3 ? '<button type="button" class="btn" data-less>접기</button>' : ''}</li>` : '') + (day ? foot(day, list) : '');
  }
  // 하루에 종류가 여러 개면 아이콘을 3초마다 번갈아 보여 줌
  setInterval(() => {
    turn++;
    $('grid').querySelectorAll('button>span').forEach(s => { const n = s.children.length; if (n > 1) [...s.children].forEach((x, j) => x.classList.toggle('on', j === turn % n)); });
  }, 3000);
  const move = k => { const [y, m] = ym.split('-').map(Number); ym = new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7); draw();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('grid').animate([{ transform: `translateX(${k * 36}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
  };
  // 옆으로 밀어서 달 넘기기. 밀고 난 직후의 클릭은 날짜 선택으로 치지 않음
  const box = $('grid').parentElement; let from = null, swiped = false;
  box.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; swiped = false; });
  addEventListener('pointerup', e => {
    if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; move(dx < 0 ? 1 : -1); }
  });
  addEventListener('pointercancel', () => { from = null; });
  box.addEventListener('click', e => { if (swiped) { swiped = false; e.stopPropagation(); } }, true);
  $('prev').onclick = () => move(-1); $('nextm').onclick = () => move(1);
  $('grid').onclick = e => { const d = e.target.closest('button')?.dataset.d; if (!d) return; day = day === d ? null : d; draw(); $('grid').querySelector(`[data-d="${d}"]`)?.focus({ preventScroll: true }); onPick(day); };
  $('toggle').onclick = () => { if (day) day = null; else showPast = !showPast; limit = 3; draw(); };
  $('gigs').addEventListener('click', e => { if ('more' in e.target.dataset) { limit += 20; draw(); }
    if ('less' in e.target.dataset) { limit = 3; draw(); $('listname').scrollIntoView({ block: 'center' }); } });
  return { draw, show(d) { day = d; ym = d.slice(0, 7); draw(); } };
}

/* 소개: 맨 위 --- 사이에 이름 등, 아래에 소개글 */
export function parseProfile(text) {
  const m = text.match(/^\s*---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/), o = { bio: m ? m[2] : text };
  for (const l of (m ? m[1] : '').split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return o;
}
export const profileHTML = p => `<h1>${esc(p.name)}<small>${esc(p.alias)}</small></h1><p class="role">${esc(p.role)}</p>`;
/* 메인 사진: 한 줄에 하나씩 - images/파일.jpg | 80% | images/originals/파일.jpg
   (가운데는 보여줄 높이: 0% 맨 위, 100% 맨 아래. 뒤는 내려받기용 원본이고, 빼면 앞의 사진을 그대로 내려받음) */
export const parsePhotos = t => t.split(/\r?\n/).map(l => l.match(/^\s*[-*]\s+([^\s|]+)(?:\s*\|\s*(\d{1,3})\s*%?)?(?:\s*\|\s*([^\s|]+))?/)).filter(Boolean).map(m => ({ path: m[1], pos: Math.min(100, +(m[2] || 0)), orig: m[3] || '' }));
export const writePhotos = a => a.map(p => `- ${p.path}${p.pos || p.orig ? ` | ${p.pos}%` : ''}${p.orig ? ` | ${p.orig}` : ''}\n`).join('');
export const pressHTML = t => parsePhotos(t).map((p, i) => { const f = p.orig || p.path, x = f.match(/\.(\w+)$/)?.[1] || 'jpg';
  return `<a href="${esc(photoURL(f))}" download="Kopt_photo_${i + 1}.${esc(x)}"><img src="${esc(photoURL(p.path))}" alt="고광종 사진 ${i + 1}" loading="lazy"><span>원본 다운로드</span></a>`; }).join('');
export const photoURL = p => new URL(safe(p), import.meta.url).href;
export const bioHTML = p => md(p.bio);

/* "## 제목" 단위로 나누기 */
const sections = t => t.split(/^##\s+/m).slice(1).map(s => { const i = s.search(/\r?\n/); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i)]; });
export const careerHTML = t => sections(t).map(([h, b], i) =>
  `<details class="year"${i ? '' : ' open'}><summary>${inline(h)}</summary><div>${md(b)}</div></details>`).join('');

/* 음반: ## 곡 제목, 그 아래 설명(줄마다 한 줄로 표시), [Spotify](주소) [YouTube](주소) / ![](커버)
   커버를 안 적으면 유튜브 영상 주소의 썸네일을 씁니다. */
const ytId = u => u.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/)?.[1];
const thumb = (id, size) => `https://i.ytimg.com/vi/${id}/${size}.jpg`;
const BRAND = [
  [/spotify\./, '<path fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm5 15.900c-.3.400-.8.500-1.200.3-2.600-1.600-5.900-2-9.700-1.100-1 .2-1.400-1.400-.4-1.700 4.200-.9 7.900-.5 10.900 1.300.4.300.6.800.4 1.200zm1.400-3.200c-.3.500-1 .7-1.500.4-3-1.800-7.500-2.400-11-1.300-1.300.4-1.900-1.600-.6-2 4-1.200 9-.6 12.600 1.500.6.300.8.900.5 1.400zm.1-3.200C15 8.400 9 8.200 5.600 9.200 4 9.700 3.300 7.300 4.900 6.800 8.900 5.600 15.500 5.800 19.700 8.300c1.400.9.2 3-1.200 2.200z"/>'],
  [/youtu\.?be/, '<path fill-rule="evenodd" d="M4 4h16a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zm6 4.500v7l6-3.500z"/>'],
];
export const albumsHTML = t => sections(t).map(([h, b]) => {
  const links = [...b.matchAll(/(!?)\[([^\]]*)\]\((\S+?)\)/g)], img = links.find(m => m[1]), go = links.filter(m => !m[1]);
  const id = go.map(m => ytId(m[3])).find(Boolean), src = img ? new URL(safe(img[3]), import.meta.url).href : id && thumb(id, 'mqdefault');
  const note = links.reduce((s, m) => s.replace(m[0], ''), b).split(/\r?\n/).filter(l => l.trim());
  return `<article class="album"><div class="cover">${src ? `<img src="${esc(src)}" alt="${esc(h)} 앨범 커버" loading="lazy">` : ''}</div>
    <div><h3>${inline(h)}</h3>${note.map(l => `<p>${inline(l)}</p>`).join('')}<p class="go">${go.map(m => `<a href="${esc(safe(m[3]))}" ${ext}><svg viewBox="0 0 24 24" aria-hidden="true">${BRAND.find(x => x[0].test(m[3]))?.[1] || ''}</svg>${esc(m[2])}</a>`).join('')}</p></div></article>`;
}).join('');

/* 영상: - [제목](유튜브 주소) 설명 */
const LINK = /^\s*[-*]\s*\[([^\]]+)\]\((\S+?)\)\s*(.*)$/;
export const videosHTML = t => t.split(/\r?\n/).map(l => l.match(LINK)).filter(Boolean).map(([, title, url, note]) => {
  const id = ytId(url);
  const cap = `<b>${esc(title)}</b>${note ? `<span>${esc(note)}</span>` : ''}`;
  return id ? `<article class="video"><button data-yt="${id}" aria-label="${esc(title)} 재생"><img src="${thumb(id, 'hqdefault')}" alt="" loading="lazy"></button>${cap}</article>`
    : `<article class="video"><a href="${esc(safe(url))}" ${ext}>${cap}</a></article>`;
}).join('');

/* 공연장: ## 이름 (동네), 그 아래 주소/위치/인스타/홈페이지/시간/관람비/사진(두 장까지), 나머지 줄은 코멘트 */
const VKEYS = { 주소: 'address', 위치: 'at', 인스타: 'insta', 인스타그램: 'insta', 홈페이지: 'web', 시간: 'time', 공연시간: 'time', 관람비: 'fee', 입장료: 'fee', 공연비: 'fee', 사진: 'pics' };
export const SEOUL = [37.545, 126.985];
export const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_OPT = { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', referrerPolicy: 'strict-origin-when-cross-origin' };
export const parseVenues = t => sections(t).map(([h, b]) => {
  const m = h.match(/^(.*?)\s*(?:\(([^()]*)\))?$/), v = { name: m[1] || h, area: m[2] || '', address: '', at: null, insta: '', web: '', time: '', fee: '', pics: '', note: '' }, note = [];
  for (const l of b.split(/\r?\n/)) {
    const k = !note.length && l.match(/^\s*([가-힣]+(?: 시간)?)\s*:\s*(.*)$/), key = k && VKEYS[k[1].replace(' ', '')];
    if (key) v[key] = k[2].trim(); else if (note.length || l.trim()) note.push(l);
  }
  v.pics = v.pics.split(',').map(s => s.trim()).filter(Boolean).slice(0, 2);
  const p = String(v.at || '').split(',').map(s => parseFloat(s)); v.at = p.length === 2 && p[0] > 33 && p[0] < 39 && p[1] > 124 && p[1] < 132 ? p : null;
  v.insta = v.insta.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''); v.note = note.join('\n').trim();
  return v;
});
export const writeVenues = a => a.map(v => [`## ${v.name}${v.area ? ` (${v.area})` : ''}`, ...[['주소', v.address], ['위치', v.at?.map(n => (+n).toFixed(5)).join(', ')], ['인스타', v.insta], ['홈페이지', v.web], ['시간', v.time], ['관람비', v.fee], ['사진', v.pics?.join(', ')]].filter(x => x[1]).map(x => x.join(': ')), ...(v.note ? ['', v.note] : [])].join('\n') + '\n').join('\n');
// 일정의 장소와 같은 곳인지: 괄호 안 동네와 띄어쓰기는 무시하고, "탄주"와 "탄주 1호점"처럼 앞이 같으면 같은 곳. 여럿이면 먼저 적힌 곳
const plain = s => s.replace(/^@/, '').replace(/\(.*?\)/g, '').replace(/\s/g, '').toLowerCase();
export const venueOf = (venues, place) => { const b = plain(place || ''), a = venues.map(v => plain(v.name)), i = a.indexOf(b); return !b ? -1 : i >= 0 ? i : a.findIndex(x => x && (x.startsWith(b) || b.startsWith(x))); };
export const venueHTML = (v, gig, src = photoURL) => {
  const q = encodeURIComponent(`${v.name} ${v.area}`.trim());
  const go = [v.insta && ['인스타그램', `https://www.instagram.com/${encodeURIComponent(v.insta)}/`], v.web && ['홈페이지', safe(v.web)], ['네이버 지도', `https://map.naver.com/p/search/${q}`], ['카카오맵', v.at ? `https://map.kakao.com/link/map/${encodeURIComponent(v.name)},${v.at}` : `https://map.kakao.com/link/search/${q}`]].filter(Boolean);
  const pics = v.pics.length ? `<div class="vpics">${v.pics.map((p, i) => `<a href="${esc(src(p))}" ${ext}><img src="${esc(src(p))}" alt="${esc(v.name)} 사진 ${i + 1}" loading="lazy"></a>`).join('')}</div>` : '';
  return `${pics}<button type="button" class="vname">${esc(v.name)}<small>${esc(v.area)}</small></button>${v.address ? `<p>${esc(v.address)}</p>` : ''}<p class="when">${esc(v.time || '영업시간은 공연장에 문의해 주세요')}</p>${v.fee ? `<p class="when">관람비 ${esc(v.fee)}</p>` : ''}${gig ? `<p class="mygig">고광종 다음 공연: ${dateText(gig.date)} ${timeText(gig)}</p>` : ''}${v.note ? `<div class="say">${md(v.note)}</div>` : ''}<div class="vgo">${go.map(([t, u]) => `<a href="${esc(u)}" ${ext}>${t}</a>`).join('')}</div>`;
};

/* 연락처: - [이름](주소) 표시글  또는  - 이름: 값 (누르면 복사) */
export const linksHTML = t => t.split(/\r?\n/).map(l => {
  let m = l.match(LINK);
  if (m) return `<li><a href="${esc(safe(m[2]))}" ${ext}><b>${esc(m[1])}</b><span>${esc(m[3])}</span></a></li>`;
  m = l.match(/^\s*[-*]\s*([^:]+):\s*(.+)$/);
  return m ? `<li><button data-copy="${esc(m[2].trim())}"><b>${esc(m[1])}</b><span>${esc(m[2])}</span></button></li>` : '';
}).join('');

// 영상 재생, 연락처 복사
export function wire(root) {
  root.addEventListener('click', async ev => {
    const v = ev.target.closest('[data-yt]'), c = ev.target.closest('[data-copy]');
    if (v) v.closest('.video').classList.add('playing');
    if (v) v.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.dataset.yt}?autoplay=1&playsinline=1" title="연주 영상" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    if (c) {
      const s = c.querySelector('span');
      try { await navigator.clipboard.writeText(c.dataset.copy); s.textContent = '복사했어요'; } catch { s.textContent = c.dataset.copy; }
      setTimeout(() => s.textContent = c.dataset.copy, 1400);
    }
  });
}
