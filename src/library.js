const $ = selector => document.querySelector(selector);
const books = window.courseBooks;
const params = new URLSearchParams(location.search);
const book = books.find(item => item.id === params.get('book')) || books[0];
const selector = $('#books');
const query = $('#query');

if (books.length > 1) {
  selector.hidden = false;
  for (const item of books) selector.add(new Option(item.label + ' · ' + item.title, item.id));
  selector.value = book.id;
  selector.onchange = () => location.search = '?book=' + selector.value;
}
$('#title').textContent = book.title;
$('#edition').textContent = book.label;
document.title = book.title + ' · 高中历史课件库';

function clone(id) {
  return $(id).content.firstElementChild.cloneNode(true);
}

function createCard(unit, lessons) {
  const card = clone('#unit');
  const link = card.querySelector('.cover');
  link.href = unit.href;
  card.querySelector('.label').textContent = unit.label;
  card.querySelector('h2').textContent = unit.title;
  if (unit.cover) card.querySelector('img').src = unit.cover;
  else card.querySelector('img').remove();
  for (const lesson of lessons) {
    const row = clone('#lesson');
    row.href = unit.href + '#' + lesson.start;
    row.querySelector('span').textContent = '第' + lesson.number + '课';
    row.querySelector('strong').textContent = lesson.title;
    card.querySelector('.lessons').append(row);
  }
  return card;
}

const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s/g, '');
function render() {
  const term = normalize(query.value);
  const cards = [];
  let count = 0;
  for (const unit of book.units) {
    const match = normalize(unit.label + unit.title).includes(term);
    const lessons = match ? unit.lessons : unit.lessons.filter(l =>
      normalize('第' + l.number + '课' + l.title).includes(term));
    if (!match && !lessons.length) continue;
    cards.push(createCard(unit, lessons));
    count += lessons.length;
  }
  $('#units').replaceChildren(...cards);
  $('#count').textContent = cards.length + ' 个单元' + (count ? '  ·  ' + count + ' 课' : '');
  $('#empty').hidden = cards.length > 0;
}

const buttons = document.querySelectorAll('[data-view]');
function setView(view) {
  $('#units').classList.toggle('list', view === 'list');
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.view === view));
}
for (const b of buttons) b.onclick = () => {
  setView(b.dataset.view);
  try { localStorage.setItem('history.library.view', b.dataset.view); } catch {}
};
try { if (localStorage.getItem('history.library.view') === 'list') setView('list'); } catch {}
query.oninput = render;
$('#clear').onclick = () => { query.value = ''; render(); query.focus(); };
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && event.target !== query) {
    event.preventDefault();
    query.focus();
  }
});
window.addEventListener('pageshow', e => { if (e.persisted) render(); });
render();
