import * as C from './content.js';
const $ = id => document.getElementById(id);
const load = async n => { const r = await fetch(`content/${n}.md`, { cache: 'no-cache' }); if (!r.ok) throw r.status; return r.text(); };
const fail = '<p class="empty">내용을 불러오지 못했어요. 새로고침해 주세요.</p>';
const put = (name, id, html, empty) => load(name).then(t => $(id).innerHTML = html(t) || `<p class="empty">${empty}</p>`, () => $(id).innerHTML = fail);

$('legend').innerHTML = C.KINDS.map(k => `<span>${C.icon(k)}${k}</span>`).join('');
$('yr').textContent = C.today().slice(0, 4);
C.wire(document);
load('profile').then(t => { const p = C.parseProfile(t); $('profile').innerHTML = C.profileHTML(p); $('bio').innerHTML = C.bioHTML(p); }, () => {});
put('career', 'careerList', C.careerHTML, '준비 중입니다.');
put('albums', 'albumList', C.albumsHTML, '음반 소식을 준비하고 있어요.');
put('videos', 'videoList', C.videosHTML, '연주 영상은 <a href="https://www.youtube.com/@koptbass" target="_blank" rel="noopener">유튜브 채널</a>에서 볼 수 있어요.');
put('links', 'linkList', C.linksHTML, '준비 중입니다.');

/* 일정 */
load('schedule').then(t => {
  const all = C.parseSchedule(t).events, now = C.today(), coming = all.filter(e => e.date >= now), past = all.filter(e => e.date < now).reverse();
  let ym = now.slice(0, 7), day = null, showPast = false, limit = 3;
  if (coming[0]) { const e = coming[0]; $('next').hidden = false; $('next').innerHTML = `<span class="d">${C.ddayText(e.date)}</span>다음 공연, ${C.dateText(e.date)} ${C.timeText(e)}<b>${C.esc(e.title)}</b>${C.esc(e.place)}`; }
  function draw() {
    const [y, m] = ym.split('-').map(Number), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    $('month').textContent = `${y}년 ${m}월`;
    let h = [...'일월화수목금토'].map(d => `<span>${d}</span>`).join('') + '<i></i>'.repeat(lead);
    for (let i = 1; i <= n; i++) {
      const d = `${ym}-${String(i).padStart(2, '0')}`, list = all.filter(e => e.date === d), k = list.length;
      h += `<button data-d="${d}" class="${k ? 'has' : ''}${d === now ? ' now' : ''}${d === day ? ' sel' : ''}" ${k ? `aria-label="${i}일, ${list.map(e => e.kind).join(', ')}" aria-pressed="${d === day}"` : 'disabled'}>${i}<span>${list.slice(0, C.MAX).map(e => C.icon(e.kind)).join('')}</span></button>`;
    }
    $('grid').innerHTML = h;
    const list = day ? all.filter(e => e.date === day) : showPast ? past : coming;
    $('listname').textContent = day ? C.dateText(day) : showPast ? '지난 공연' : '다가오는 공연';
    $('toggle').textContent = day ? '전체 보기' : showPast ? '다가오는 공연' : past.length ? '지난 공연' : '';
    $('gigs').innerHTML = list.slice(0, day ? 99 : limit).map(C.eventHTML).join('') + (!day && list.length > limit ? `<li><button class="btn" data-more>${list.length - limit}개 더 보기</button></li>` : '') || '<li class="empty">예정된 공연이 없어요.</li>';
  }
  const move = k => { const [y, m] = ym.split('-').map(Number); ym = new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7); draw(); };
  $('prev').onclick = () => move(-1); $('nextm').onclick = () => move(1);
  $('grid').onclick = e => { const d = e.target.closest('button')?.dataset.d; if (!d) return; day = day === d ? null : d; draw(); $('grid').querySelector(`[data-d="${d}"]`)?.focus({ preventScroll: true }); };
  $('toggle').onclick = () => { if (day) day = null; else showPast = !showPast; limit = 3; draw(); };
  $('gigs').onclick = e => { if ('more' in e.target.dataset) { limit += 20; draw(); } };
  draw();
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
