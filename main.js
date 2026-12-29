import * as C from './content.js';
const $ = id => document.getElementById(id);
const load = async n => { const r = await fetch(`content/${n}.md`, { cache: 'no-cache' }); if (!r.ok) throw r.status; return r.text(); };
const fail = '<p class="empty">내용을 불러오지 못했어요. 새로고침해 주세요.</p>';
const put = (name, id, html, empty) => load(name).then(t => $(id).innerHTML = html(t) || `<p class="empty">${empty}</p>`, () => $(id).innerHTML = fail);

$('yr').textContent = C.today().slice(0, 4);
C.wire(document);
load('profile').then(t => { const p = C.parseProfile(t); $('profile').innerHTML = C.profileHTML(p); $('bio').innerHTML = C.bioHTML(p); }, () => {});
put('career', 'careerList', C.careerHTML, '준비 중입니다.');
put('albums', 'albumList', C.albumsHTML, '음반 소식을 준비하고 있어요.');
put('videos', 'videoList', C.videosHTML, '연주 영상은 <a href="https://www.youtube.com/@koptbass" target="_blank" rel="noopener">유튜브 채널</a>에서 볼 수 있어요.');
put('links', 'linkList', C.linksHTML, '준비 중입니다.');

/* 일정 */
load('schedule').then(t => {
  const all = C.parseSchedule(t).events, e = all.find(x => x.date >= C.today());
  if (e) { $('next').hidden = false; $('next').innerHTML = `<span class="d">${C.ddayText(e.date)}</span>다음 공연, ${C.dateText(e.date)} ${C.timeText(e)}<b>${C.esc(e.title)}</b>${C.esc(e.place)}`; }
  C.calendar({ get: () => all, item: C.eventHTML }).draw();
}).catch(() => $('gigs').innerHTML = `<li>${fail}</li>`);

/* 현재 보고 있는 메뉴 표시 */
const nav = [...document.querySelectorAll('nav a')];
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) nav.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-30% 0px -65%' });
document.querySelectorAll('main section').forEach(s => io.observe(s));

/* 음반·영상 접기: 닫으면 재생 중인 영상도 멈추고, 메뉴로 이동하면 다시 열림 */
$('videoList').closest('details').addEventListener('toggle', e => {
  if (!e.target.open) e.target.querySelectorAll('iframe').forEach(f => { const s = f.src.replace('autoplay=1', 'autoplay=0'); f.src = s; });
});
nav.forEach(a => a.addEventListener('click', () => { const d = document.querySelector(a.hash + ' .fold'); if (d) d.open = true; }));

/* 방문자 수: 무료 카운터 서비스(Abacus)에 숫자만 저장. 같은 브라우저는 하루에 한 번만 셈 */
const COUNTER = 'https://abacus.jasoncameron.dev', SPACE = 'vd5bde16112cbb4a7', START = 0; // START: 예전 방문자 수를 더하고 싶을 때
(async () => {
  const day = C.today(), local = /^(localhost|127\.|$)/.test(location.hostname);
  let seen = local; try { seen ||= localStorage.getItem('kopt-visit') === day; } catch {}
  const ask = async key => {
    const r = await fetch(`${COUNTER}/${seen ? 'get' : 'hit'}/${SPACE}/${key}`, { cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (r.status === 404) return 0; if (!r.ok) throw r.status;
    return (await r.json()).value;
  };
  const [now, total] = await Promise.all([ask('d-' + day), ask('total')]);
  if (!seen) try { localStorage.setItem('kopt-visit', day); } catch {}
  $('visits').textContent = `Today ${now.toLocaleString()} | Total ${(total + START).toLocaleString()}`;
})().catch(() => {}); // 서비스가 멈추면 숫자만 숨김
