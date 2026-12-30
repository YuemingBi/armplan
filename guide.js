'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const en = document.documentElement.lang === 'en';
const tr = (zh, english) => en ? english : zh;
const language = $('#language');
if (en && location.protocol === 'file:') language.href = 'index.html';
const other = new URL(language.href);
const url = new URL(location.href);
const pref = url.searchParams.get('lang');
// A direct index link can refresh a cached redirect from the former Pages domain.
if (!en && url.pathname.endsWith('/index.html') && url.search === '?refresh=1') {
  const home = new URL('./', url);
  fetch(home, {cache:'reload', mode:'same-origin', redirect:'error'})
    .then(async response => {
      if (!response.ok) return;
      await response.text();
      home.hash = location.hash;
      history.replaceState(history.state, '', home);
    })
    .catch(() => {}); // The direct link remains usable if the root is unavailable.
  url.searchParams.delete('refresh');
}
url.searchParams.delete('lang');
other.search = url.search;
other.hash = url.hash;

// Keep old language links, including bookmarked examples and query parameters.
if (pref === 'zh' || pref === 'en') {
  if ((pref === 'en') !== en) location.replace(other);
  else history.replaceState(history.state, '', url);
}
language.href = other;
language.addEventListener('click', () => {
  const top = header.getBoundingClientRect().bottom;
  // A bookmark identifies the specific demo even when several share a row.
  const target = document.getElementById(location.hash.slice(1));
  const y = target?.getBoundingClientRect().top;
  if (y >= top && y < innerHeight) {
    other.hash = target.id;
  } else {
    const first = $$('figure, .section-title, .start').find(el => el.getBoundingClientRect().bottom > top);
    other.hash = scrollY > top ? first?.closest('[id]')?.id || '' : '';
  }
  language.href = other;
});

let toastTimer;
async function copyCommand(value){
 let ok=false;
 try{await navigator.clipboard.writeText(value);ok=true}catch{
   const input=document.createElement('textarea');input.value=value;input.style.cssText='position:fixed;left:-120vw';document.body.append(input);input.select();
   try{ok=document.execCommand('copy')}catch{}input.remove()
 }
 if(!ok){prompt(tr('复制命令','Copy command'),value);return}
 const toast=$('.toast');toast.hidden=false;toast.textContent=tr('命令已复制','Copied');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>toast.hidden=true,1600);
}
$$('[data-code]').forEach(b => {
  b.onclick = () => copyCommand(document.getElementById(b.dataset.code).textContent);
});

// Native anchors keep history and bookmarks intact. Highlight only the section in view.
const nav = $$('.navlinks a').map(a => [a, $(a.hash)]);
const header = $('header');
const setup = $('#start');
let current;
function indicateSection() {
  const marker = header.getBoundingClientRect().bottom + 90;
  let active = null;
  for (const [link, section] of nav) {
    if (section.getBoundingClientRect().top <= marker) active = link;
  }
  if (setup.getBoundingClientRect().top <= marker) active = null;
  if (current === active) return;
  current?.removeAttribute('aria-current');
  current = active;
  current?.setAttribute('aria-current','location');
}
indicateSection();
window.addEventListener('scroll', indicateSection, {passive:true});
window.addEventListener('resize', indicateSection);
window.addEventListener('pageshow', indicateSection);
