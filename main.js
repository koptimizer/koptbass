import * as C from './content.js?v=261230141904';
const $ = id => document.getElementById(id);
const load = async n => { const r = await fetch(`content/${n}.md`, { cache: 'no-cache' }); if (!r.ok) throw r.status; return r.text(); };
const fail = '<p class="empty">내용을 불러오지 못했어요. 새로고침해 주세요.</p>';
const put = (name, id, html, empty) => load(name).then(t => $(id).innerHTML = html(t) || `<p class="empty">${empty}</p>`, () => $(id).innerHTML = fail);

$('yr').textContent = C.today().slice(0, 4);
C.wire(document);
const stopVideos = list => list.forEach(f => { f.src = f.src.replace('autoplay=1', 'autoplay=0'); });
$('videoList').addEventListener('click', e => {
  if (!e.target.matches('.morev')) return;
  const box = $('videoList'), open = box.classList.toggle('all');
  e.target.textContent = open ? '접기' : e.target.dataset.more;
  if (!open) { stopVideos([...box.querySelectorAll('iframe')].filter(f => !f.offsetParent)); $('videos').scrollIntoView(); } // 접혀서 안 보이는 영상은 멈춤
});
load('profile').then(t => { const p = C.parseProfile(t); $('profile').innerHTML = C.profileHTML(p); $('bio').innerHTML = C.bioHTML(p); }, () => {});
put('career', 'careerList', C.careerHTML, '준비 중입니다.');
put('albums', 'albumList', C.albumsHTML, '음반 소식을 준비하고 있어요.');
const FIRST = 6; // 처음에 보여 줄 영상 수
put('videos', 'videoList', t => { const h = C.videosHTML(t), n = h.split('<article').length - 1 - FIRST; return h && h + (n > 0 ? `<button class="btn morev" data-more="${n}개 더 보기">${n}개 더 보기</button>` : ''); }, '연주 영상은 <a href="https://www.youtube.com/@koptbass" target="_blank" rel="noopener">유튜브 채널</a>에서 볼 수 있어요.');
put('links', 'linkList', C.linksHTML, '준비 중입니다.');

/* 일정 */
Promise.all([load('schedule'), load('venues').then(C.parseVenues, () => [])]).then(([t, venues]) => {
  const all = C.parseSchedule(t).events, e = all.find(x => x.date >= C.today() && x.kind !== '외부일정'); // 외부일정은 공연이 아니라서 맨 위 띠에는 안 나옴
  if (e) { $('next').hidden = false; $('next').innerHTML = `<span class="d">${C.ddayText(e.date)}</span>다음 공연, ${C.dateText(e.date)} ${C.timeText(e)}<b>${C.esc(e.title)}</b>${C.esc(C.placeText(e))}${e.members ? `<span class="w">${C.esc(e.members)}</span>` : ''}`; }
  C.calendar({ get: () => all, item: e => C.eventHTML(e, venues[C.venueOf(venues, e.place)]?.name) }).draw();
}).catch(() => $('gigs').innerHTML = `<li>${fail}</li>`);

/* 현재 보고 있는 메뉴 표시 */
const nav = [...document.querySelectorAll('nav a')];
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) nav.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-30% 0px -65%' });
document.querySelectorAll('main section').forEach(s => io.observe(s));

/* 음반·영상 접기: 닫으면 재생 중인 영상도 멈추고, 메뉴로 이동하면 다시 열림 */
$('videoList').closest('details').addEventListener('toggle', e => {
  if (!e.target.open) stopVideos(e.target.querySelectorAll('iframe'));
});
nav.forEach(a => a.addEventListener('click', () => { const d = document.querySelector(a.hash + ' .fold:not(.press)'); if (d) d.open = true; }));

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

/* 메인 사진: 3초마다 넘기고, 옆으로 밀거나 점을 눌러도 넘어감.
   기기에서 '동작 줄이기'를 켠 경우에는 서서히 바뀌는 효과 없이 바로 바뀜 (site.css) */
load('photos').then(t => {
  // 포스터용 사진: 처음 펼칠 때 미리보기를 만듦
  const press = $('press'), fillPress = () => { if (press.open && !$('pressList').innerHTML) $('pressList').innerHTML = C.pressHTML(t); };
  press.addEventListener('toggle', fillPress); fillPress();
  const photos = C.parsePhotos(t), list = photos.map(p => C.photoURL(p.path)), box = $('shots'), first = box.firstElementChild;
  if (!list.length) return;
  if (first.src !== list[0]) first.src = list[0];
  first.style.objectPosition = `50% ${photos[0].pos}%`;
  if (list.length < 2) return;
  const shots = [first];
  let cur = 0, timer, x0 = null;
  const wait = () => { clearTimeout(timer); timer = setTimeout(() => document.hidden ? wait() : go(cur + 1), 3000); };
  async function go(n, step = 1) {
    clearTimeout(timer);
    // 아직 안 받은 사진은 다 받은 뒤에 넘기고, 열리지 않는 사진은 건너뜀
    for (let tries = 0; tries < list.length; tries++, n += step) {
      n = (n + list.length) % list.length;
      const im = shots[n] ??= Object.assign(new Image(), { src: list[n], alt: '고광종', draggable: false });
      im.style.objectPosition = `50% ${photos[n].pos}%`;
      try { await im.decode(); } catch { continue; }
      if (!im.isConnected) { box.append(im); im.offsetWidth; }
      shots.forEach((s, i) => { s.classList.toggle('on', i === n); s.ariaHidden = i !== n; });
      [...$('dots').children].forEach((d, i) => d.setAttribute('aria-current', i === n));
      cur = n; break;
    }
    wait();
  }
  $('dots').innerHTML = list.map((_, i) => `<button aria-label="사진 ${i + 1}" aria-current="${!i}"></button>`).join('');
  $('dots').onclick = e => { const i = [...$('dots').children].indexOf(e.target); if (i >= 0) go(i); };
  box.onpointerdown = e => { x0 = e.clientX; };
  addEventListener('pointerup', e => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) go(cur - Math.sign(d), -Math.sign(d)); });
  addEventListener('pointercancel', () => { x0 = null; });
  wait();
}).catch(() => { $('press').hidden = true; });
C.freshen(() => !document.querySelector('.video iframe')); // 영상을 보는 중에는 그대로 둠
