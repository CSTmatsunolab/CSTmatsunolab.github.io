'use strict';
const app = document.querySelector('#app');
const gate = document.querySelector('#gate');
const message = document.querySelector('#message');
const icons = {
  slides: '<path d="M3 4h18M5 4v12h14V4M12 16v5m-4 0 4-3 4 3M9 12l3-3 2 2 2-2"/>',
  abstract: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Zm0 0v5h5M9 12h6M9 16h6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 15v2"/>',
  date: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7.5 3v4M16.5 3v4M3 10.5h18M8 15h2M14 15h2"/>',
  time: '<circle cx="12" cy="12" r="9.25"/><path d="M12 6.5V12l3.5 2"/>',
  link: '<path d="M10.5 13.5a4.7 4.7 0 0 0 6.7 0l3-3a4.74 4.74 0 0 0-6.7-6.7l-1.8 1.8M13.5 10.5a4.7 4.7 0 0 0-6.7 0l-3 3a4.74 4.74 0 1 0 6.7 6.7l1.8-1.8"/>',
  print: '<path d="M6 8V3h12v5M6 18H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2M17 11.5h1"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.9"/><path d="m16 16 5 5"/>',
  break: '<path d="M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h1.7a2.9 2.9 0 0 1 0 5.8H17M2 22h17M7 2v2.5M12 2v2.5"/>',
  tick: '<path d="M4 12.5l5 5L20 6.5"/>',
  clear: '<path d="m6 6 12 12M18 6 6 18"/>'
};
function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${icons[name]}</svg>`;
}
const asMinutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const pad = n => String(n).padStart(2, '0');
const clock = t => pad(Math.floor(t / 60)) + ':' + pad(t % 60);
const range = (s, e) => `<time>${s}</time><span class="dash">–</span><time>${e}</time>`;
// Only the corrected schedule controls the clock, navigation and current talk.
function revision(previous, current, type) {
  if (!previous) return current;
  return `<span class="revision ${type}"><del aria-hidden="true">${previous}<svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 18 L100 2" vector-effect="non-scaling-stroke"/></svg></del><ins>${current}</ins></span>`;
}
function slotRange(from, to, oldFrom, oldTo) {
  const previous = from === oldFrom && to === oldTo ? '' : clock(oldFrom) + '–' + clock(oldTo);
  return revision(previous, `<span class="slot-time">${range(clock(from),clock(to))}</span>`, 'range-correction');
}
const grade = id => (id[0] === 'B' ? '学部' : '修士') + id[1] + '年';
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s/g,'').replaceAll('髙','高')
  .replace(/[齋斎齊]/g,'斉').replaceAll('德','徳').replaceAll('淺','浅')
  .replaceAll('嶋','島').replaceAll('澤','沢');
const rootTitle = document.title;
let dispose = () => {};
let serial = 0;
const decode = s => Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));

async function openProgram() {
  const ticket = ++serial;
  dispose();
  app.hidden = true;
  app.replaceChildren();
  gate.hidden = false;
  document.title = rootTitle;
  const fragment = location.hash.slice(1);
  message.textContent = '案内されたURLを、# 以降も含めて開いてください。';
  if (!/^[A-Za-z0-9_-]{43}$/.test(fragment)) return;
  if (!globalThis.crypto?.subtle) {
    message.textContent = '最新のブラウザで共有リンクを開いてください。';
    return;
  }
  try {
    const raw = decode(fragment + '=');
    const canonical = btoa(String.fromCharCode(...raw)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
    if (canonical !== fragment) throw new Error();
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const payload = decode(document.querySelector('meta[name="payload"]').content);
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:payload.slice(0, 12)},key,payload.slice(12));
    if (ticket !== serial) return;
    render(JSON.parse(new TextDecoder().decode(plain)));
    gate.hidden = true;
    app.hidden = false;
  } catch {
    if (ticket !== serial) return;
    app.replaceChildren();
    message.textContent = 'リンクを確認できませんでした。共有されたURLを末尾までコピーして開いてください。';
  }
}

function render(data) {
  const {lab, title, date, start, end, groups, change} = data;
  const day = new Date(date + 'T00:00:00Z');
  const dateJP = day.getUTCFullYear() + '年' + (day.getUTCMonth()+1) + '月' + day.getUTCDate() + '日（' + '日月火水木金土'[day.getUTCDay()] + '）';
  const total = groups.reduce((sum, g) => sum + g.people.length, 0);
  const label = text => {
    const span = document.createElement('span');
    span.textContent = text;
    return span.innerHTML;
  };
  document.title = title + ' | ' + lab;
  function materialLinks(group, name, number) {
    const files = group.materials?.[name];
    if (!files || !/^[a-z0-9-]+\.app\.box\.com$/.test(data.boxHost)) return '';
    const links = [];
    for (const [kind, caption] of [['slides', 'スライド'], ['abstract', '要旨']]) {
      const file = files[kind];
      if (typeof file !== 'string' || !/^[1-9][0-9]{7,20}$/.test(file)) continue;
      links.push(`<a class="material ${kind}" href="https://${data.boxHost}/file/${file}"
        target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
        aria-label="発表${number}の${caption}をBoxで開く（新しいタブ）">${icon(kind)}${caption}</a>`);
    }
    return links.length ? `<span class="materials">${links.join('')}</span>` : '';
  }
  let list = '', nav = '', ordinal = 0, offset = 0;
  for (const group of groups) {
    const {id, people, minutes, talk} = group;
    const duration = talk ? `発表 ${talk}分<span>＋</span>質疑 ${minutes-talk}分` : `発表・質疑 計${minutes}分`;
    const timings = duration + `<span>＋</span>交代 ${change}分`;
    nav += `<button class="jump" data-group="${id}" aria-controls="group-${id}">
      <b>${id}</b><span class="nav-grade">${grade(id)}</span>${revision(offset ? clock(asMinutes(group.start) + offset) : '', `<span class="nav-start">${group.start}</span>`, 'nav-correction')}</button>`;
    let slots = '';
    for (const [i, name] of people.entries()) {
      const from = asMinutes(group.start) + i * (minutes + change);
      const to = from + minutes + change;
      slots += `<li class="slot" data-from="${from}" data-to="${to}">
        <span class="number">${pad(++ordinal)}</span>
        ${slotRange(from, to, from + offset, to + offset)}
        <span class="speaker"><span class="presenter">${label(name)}</span>
          <span class="now">現在の予定</span></span>
        ${materialLinks(group, name, ordinal)}
      </li>`;
    }
    list += `<section class="session" id="group-${id}" aria-labelledby="label-${id}" tabindex="-1">
      <header class="session-title">
        <h3 id="label-${id}"><b>${id}</b>${grade(id)}</h3>
        <span class="timings">${timings}</span>
      </header><ol>${slots}</ol></section>`;
    if (group.break) {
      const left = asMinutes(group.end);
      const right = left + group.break;
      const oldLeft = left + offset;
      const oldBreak = group.previousBreak ?? group.break;
      const oldRight = oldLeft + oldBreak;
      offset = oldRight - right;
      const breakLength = revision(oldBreak !== group.break ? oldBreak + '分' : '', group.break + '分', 'break-correction');
      nav += `<div class="nav-break">${icon('break')}<span>休憩 ${breakLength}</span><time>${group.end}</time></div>`;
      list += `<div class="pause" data-from="${left}" data-to="${right}">
        ${icon('break')}${slotRange(left, right, oldLeft, oldRight)}
        <span class="pause-label">休憩（${breakLength}）</span><span class="now">現在の予定</span></div>`;
    }
  }

  const oldEnd = offset ? clock(asMinutes(end) + offset) : '';
  const endMark = revision(oldEnd, `<time>${end}</time>`, 'end-correction');
  app.innerHTML = `
    <header class="topbar"><div class="wrap bar-content">
      <div class="brand"><img src="mark.svg" width="35" height="35" alt="">${label(lab)}</div>
      <div class="tools">
        <span class="privacy">${icon('lock')}限定共有</span>
        <button class="print" aria-label="プログラムを印刷">${icon('print')}<span>印刷</span></button>
        <button class="share" aria-label="共有リンクをコピー">${icon('link')}<span>リンクをコピー</span></button>
      </div>
    </div></header>
    <main>
      <div class="hero"><div class="wrap hero-inner">
        <p class="year">${date.slice(0,4)}年度</p>
        <h1>${label(title)}</h1>
        <div class="details"><span>${icon('date')}${dateJP}</span>
          <span>${icon('time')}<span class="duration"><time>${start}</time><span class="dash">–</span>${endMark}</span></span>
        </div>
      </div></div>
      <div class="wrap layout">
        <nav class="navigation" aria-label="学年別の開始時刻">
          <h2>タイムテーブル</h2>
          <div class="timeline">${nav}</div>
          <button class="go-now" hidden>${icon('time')}現在の予定を見る</button>
        </nav>
        <div class="agenda">
          <div class="agenda-head">
            <h2>発表順<span id="counter" aria-live="polite">全${total}件</span></h2>
            <div class="search">${icon('search')}<input id="query" type="search" aria-label="発表者・チーム名で検索" placeholder="発表者・チーム名で検索" autocomplete="off" spellcheck="false">
              <button id="clear" aria-label="検索をクリア" hidden>${icon('clear')}</button></div>
          </div>
          <p class="note">時刻は目安です。各枠には質疑と交代の時間を含みます。<span class="box-note">資料の閲覧にはBoxのアクセス権が必要です。</span></p>
          <div class="schedule">${list}</div>
          <p id="empty" hidden>該当する発表はありません。</p>
          <div class="finish">${endMark}終了予定</div>
        </div>
      </div>
    </main>
    <div class="notice" role="status" hidden></div>`;

  const $ = selector => app.querySelector(selector);
  const all = selector => Array.from(app.querySelectorAll(selector));
  const query = $('#query'), cancel = $('#clear'), notice = $('.notice');
  const sessions = all('.session'), jumps = all('.jump'), events = all('[data-from]');
  const mobile = matchMedia('(max-width: 780px)');
  const sectionOffset = () => mobile.matches ? $('.navigation').offsetHeight + 19 : 30;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const signaler = new AbortController();
  const listen = (on, type, handler) => on.addEventListener(type,handler,{signal:signaler.signal,passive:true});
  let scrollPending = false;
  function activeSection() {
    let current = sessions.find(s => !s.hidden);
    const nearEnd = window.scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 3;
    for (const section of sessions) {
      if (!section.hidden && (section.getBoundingClientRect().top <= sectionOffset() + 45 || nearEnd)) current = section;
    }
    for (const jump of jumps) {
      if (jump.getAttribute('aria-controls') === current?.id) jump.setAttribute('aria-current','true');
      else jump.removeAttribute('aria-current');
    }
    scrollPending = false;
  }
  const sync = () => {
    if (!scrollPending) {
      scrollPending = true;
      requestAnimationFrame(activeSection);
    }
  };
  function filter() {
    const term = normalize(query.value);
    const q = typeof data.aliases?.[term] === 'string' ? normalize(data.aliases[term]) : term;
    let matches = 0;
    for (const session of sessions) {
      const items = Array.from(session.querySelectorAll('.slot'));
      const cls = session.querySelector('h3').textContent;
      for (const item of items) {
        const text = item.querySelector('.presenter').textContent;
        item.hidden = !normalize(cls + text).includes(q);
        if (!item.hidden) matches++;
      }
      session.hidden = items.every(i => i.hidden);
    }
    for (const extra of all('.pause,.finish')) extra.hidden = !!q;
    $('#empty').hidden = matches > 0;
    $('#counter').textContent = q ? matches + '件' : '全' + total + '件';
    cancel.hidden = !query.value;
    sync();
  }
  const clear = () => { query.value = ''; filter(); };
  const go = target => {
    clear();
    query.blur();
    const y = target.getBoundingClientRect().top + scrollY - sectionOffset();
    window.scrollTo({top:y, behavior:reduced.matches ? 'instant' : 'smooth'});
    target.focus({preventScroll:true});
  };
  for (const button of jumps) button.onclick = () => go(document.getElementById(button.getAttribute('aria-controls')));
  query.oninput = filter;
  cancel.onclick = () => { clear(); query.focus(); };
  $('.print').onclick = () => window.print();
  listen(window,'scroll',sync);
  listen(window,'resize',sync);
  sync();

  let timer;
  $('.share').onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      notice.innerHTML = icon('tick') + '共有リンクをコピーしました';
    } catch {
      notice.textContent = 'アドレス欄からURLを末尾までコピーしてください。';
    }
    notice.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { notice.hidden = true; }, 2700);
  };

  // Scheduled times in Japan. The highlight does not indicate actual progress.
  const midnight = Date.parse(date + 'T00:00:00+09:00');
  const jumpNow = $('.go-now');
  function tick() {
    const now = (Date.now() - midnight) / 60000;
    const current = events.find(e => Number(e.dataset.from) <= now && now < Number(e.dataset.to));
    events.forEach(e => e.classList.toggle('current', e === current));
    jumpNow.hidden = !current;
    jumpNow.onclick = current ? () => go(current) : null;
  }
  tick();
  const interval = setInterval(tick, 10000);
  listen(document,'visibilitychange',tick);
  dispose = () => { clearTimeout(timer); clearInterval(interval); signaler.abort(); };
}
window.addEventListener('hashchange',openProgram);
openProgram();
