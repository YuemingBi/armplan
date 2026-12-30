'use strict';

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const input = one('#search');
const results = one('#results');
const toc = one('#toc');
const english = document.documentElement.lang === 'en';
const language = one('#language');
const alternate = language.getAttribute('href');
const copyText = english ? 'Copy' : '复制';
if (location.protocol === 'file:') {
  all('a[href="./"]').forEach(link => link.href = 'index.html');
}
// Raw fallback HTML is not part of the manual's searchable text.
all('.demo-slot noscript').forEach(node => node.remove());
const index = all('article h2, article h3, article h4').map(heading => {
  const parts = [];
  const methods = new Set();
  for (let node = heading.nextElementSibling; node && !/^H[234]$/.test(node.tagName); node = node.nextElementSibling) {
    if (node.tagName !== 'NAV') parts.push(node.textContent);
    if (heading.id.startsWith('3') && heading.tagName === 'H4') {
      for (const code of node.querySelectorAll('td code')) {
        const name = code.textContent.split('(')[0].trim().toLowerCase();
        methods.add(name);
        methods.add(name.split('.').pop());
      }
    }
  }
  const body = parts.join(' ').replace(/\s+/g, ' ');
  return {heading, body, text: body.toLowerCase(), title: heading.textContent.toLowerCase(), methods};
});

function clearSearch() {
  input.value = '';
  results.replaceChildren();
  input.blur();
}
input.addEventListener('input', () => {
  const query = input.value.trim().toLowerCase();
  results.replaceChildren();
  if (!query) return;
  // Prefer the API definition to examples that happen to call the method.
  const term = query.replace(/\(\)$/, '');
  if (!term) return;
  const matches = index
    .map(({heading, body, text, title, methods}) => ({
      heading, body, position: text.indexOf(term),
      priority: methods.has(term) ? 2 : Number(title.includes(term))
    }))
    .filter(item => item.priority || item.position >= 0)
    .sort((a, b) => b.priority - a.priority);
  if (!matches.length) results.textContent = english
    ? 'No results. Try plan_pose, collision, or configuration.'
    : '未找到结果，请尝试 plan_pose、碰撞或配置';
  for (const {heading, body, position} of matches) {
    const link = document.createElement('a');
    link.textContent = heading.textContent;
    link.href = '#' + heading.id;
    if (position >= 0) {
      const snippet = document.createElement('small');
      snippet.textContent = body.slice(Math.max(0, position - 8), position + query.length + 28);
      link.append(snippet);
    }
    results.append(link);
  }
});
input.addEventListener('keydown', event => {
  if (event.key === 'Enter') results.firstElementChild?.click();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && input.value) clearSearch();
});
document.addEventListener('click', event => {
  if (input.value && (event.target.closest('a') || !event.target.closest('.finder'))) clearSearch();
});
window.addEventListener('hashchange', clearSearch);

for (const block of all('article pre')) {
  const bar = document.createElement('div');
  bar.className = 'codecopy';
  const button = document.createElement('button');
  button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy"/></svg>' + copyText;
  bar.append(button);
  block.before(bar);
  const label = button.lastChild;
  button.addEventListener('click', async () => {
    const text = block.textContent;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const field = document.createElement('textarea');
      field.value = text;
      field.style = 'position:fixed;left:-9000px';
      document.body.append(field);
      field.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      field.remove();
      if (!copied) { prompt(english ? 'Copy code' : '复制内容', text); return; }
    }
    label.textContent = english ? 'Copied' : '已复制';
    setTimeout(() => label.textContent = copyText, 1300);
  });
}

for (const table of all('article table')) {
  // Let long signatures wrap between the callable and its arguments.
  for (const code of table.querySelectorAll('td code')) {
    const at = code.textContent.indexOf('(');
    if (at > 0 && code.childNodes.length === 1) {
      code.firstChild.splitText(at + 1).before(document.createElement('wbr'));
    }
  }
  const fields = [...table.querySelectorAll('thead th')].map(h => h.textContent);
  for (const row of table.querySelectorAll('tbody tr')) {
    [...row.cells].forEach((cell, i) => cell.dataset.label = fields[i] || '');
  }
}

// Let native fragment navigation and browser history own document scroll.
const items = all('#toc a');
const chapters = all('.doc-links a');
const sections = all('article h2, article h3');
const topics = all('article [data-alternate]');
const offsets = sections.map(h => h.id.split('-')[0][0]);
let current = -1;
let currentTopic;
// Headings follow document order. Avoid a full layout scan on each scroll.
function lastAbove(headings, edge) {
  let low = 0, high = headings.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (headings[middle].getBoundingClientRect().top <= edge) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}
function highlight() {
  const edge = (toc.clientHeight ? one('.doc-nav') : one('aside')).getBoundingClientRect().bottom + 32;
  // The browser can reach the end of the page before the last target reaches the header.
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
  const topic = atEnd ? topics.at(-1) : topics[lastAbove(topics, edge)];
  if (topic !== currentTopic) {
    language.setAttribute('href', topic ? alternate + '#' + topic.dataset.alternate : alternate);
    currentTopic = topic;
  }
  const i = lastAbove(sections, edge);
  if (i === current) return;
  current = i;
  items.forEach((a, j) => a.classList.toggle('active', i === j));
  chapters.forEach(a => a.classList.toggle('active', a.hash[1] === offsets[i]));
  if (i < 0) {
    toc.scrollTop = 0;
    return;
  }
  if (!toc.clientHeight) return;
  const box = items[i].getBoundingClientRect();
  const visible = toc.getBoundingClientRect();
  if (box.top < visible.top || box.bottom > visible.bottom) {
    toc.scrollTop += box.top - visible.top - visible.height / 3;
  }
}
window.addEventListener('scroll', highlight, {passive: true});
window.addEventListener('resize', highlight);
window.addEventListener('pageshow', highlight);
highlight();
