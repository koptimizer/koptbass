import * as C from '../content.js?v=261230141904';
const $ = id => document.getElementById(id), L = window.L;
const load = async n => { const r = await fetch(`../content/${n}.md`, { cache: 'no-cache' }); if (!r.ok) throw r.status; return r.text(); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  const [vt, st] = await Promise.all([load('venues'), load('schedule').catch(() => '')]);
  const venues = C.parseVenues(vt), gigs = C.parseSchedule(st).events.filter(e => e.date >= C.today() && e.kind !== '외부일정');
  const next = venues.map((v, i) => gigs.find(e => C.venueOf(venues, e.place) === i));
  $('list').innerHTML = venues.map((v, i) => `<li data-i="${i}">${C.venueHTML(v, next[i])}</li>`).join('') || '<li>준비 중입니다.</li>';
  const marks = {}, map = L.map('map', { zoomControl: false, fadeAnimation: !calm, zoomAnimation: !calm });
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: 'bottomright', zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(map);
  L.tileLayer(C.TILES, C.TILE_OPT).addTo(map);
  const pts = venues.filter(v => v.at).map(v => v.at);
  if (pts.length) map.fitBounds(pts, { padding: [34, 34], maxZoom: 15 }); else map.setView(C.SEOUL, 12);
  const names = () => map.getContainer().classList.toggle('names', map.getZoom() >= 14); map.on('zoomend', names); names();
  function pick(i, from) {
    document.querySelectorAll('.venues .on,.mark.on').forEach(x => x.classList.remove('on'));
    const li = $('list').children[i]; li.classList.add('on');
    marks[i]?.getElement().classList.add('on'); marks[i]?.setZIndexOffset(1000); for (const k in marks) if (+k !== i) marks[k].setZIndexOffset(0);
    if (from !== 'list') li.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    if (from !== 'map' && venues[i].at) map.setView(venues[i].at, Math.max(map.getZoom(), 16), { animate: !calm });
  }
  venues.forEach((v, i) => {
    if (!v.at) return;
    marks[i] = L.marker(v.at, { title: v.name, alt: v.name, icon: L.divIcon({ className: 'mark', html: `<i class="pin${next[i] ? ' mine' : ''}"></i><b>${C.esc(v.name)}</b>` }) }).addTo(map).on('click', () => pick(i, 'map'));
  });
  // 홈페이지 일정에서 장소를 눌러 들어온 경우: 주소 뒤의 #이름으로 그 공연장을 펼침
  const fromHash = () => { let n = ''; try { n = decodeURIComponent(location.hash.slice(1)); } catch {} const i = n ? venues.findIndex(v => v.name === n) : -1; if (i >= 0) pick(i, 'link'); };
  addEventListener('hashchange', fromHash); fromHash();
  $('list').onclick = e => { const b = e.target.closest('.vname'); if (b) pick(+b.closest('li').dataset.i, 'list'); };
} catch (e) { console.error(e); $('list').innerHTML = '<li>내용을 불러오지 못했어요. 새로고침해 주세요.</li>'; }
C.freshen();
