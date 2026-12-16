const $ = selector => document.querySelector(selector);
const books = window.courseBooks;
const params = new URLSearchParams(location.search);
const book = books.find(item => item.id === params.get('book'));
const bookGrid = $('#books');
const unitGrid = $('#units');
const query = $('#query');

if (book) {
  document.querySelector('main').classList.add('book-open');
  bookGrid.hidden = true;
  unitGrid.hidden = false;
  $('#all-books').hidden = false;
  $('.views').hidden = false;
  $('#title').textContent = book.title;
  $('#edition').textContent = book.label;
  $('#edition').hidden = false;
  document.title = book.title + ' · 高中历史课件库';
  query.placeholder = '搜索单元、课次或标题';
  query.setAttribute('aria-label', query.placeholder);
}
$('#empty-message').textContent = book ? '没有找到匹配的课件' : '没有找到匹配的教材';

function clone(id) {
  return $(id).content.firstElementChild.cloneNode(true);
}

function unitCount(units, lessons) {
  return units + ' 个单元' + (lessons ? '  ·  ' + lessons + ' 课' : '');
}

function createBookCard(item) {
  const card = clone('#book');
  card.querySelector('.book-link').href = 'index.html?book=' + encodeURIComponent(item.id);
  card.querySelector('.book-edition').textContent = item.label;
  card.querySelector('h2').textContent = item.title;
  const image = card.querySelector('img');
  if (item.cover) image.src = item.cover;
  else image.remove();
  const lessons = item.units.reduce((total, unit) => total + unit.lessons.length, 0);
  card.querySelector('.book-count').textContent = unitCount(item.units.length, lessons);
  return card;
}

function createUnitCard(unit, lessons) {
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
  if (!book) {
    const matches = books.filter(item => normalize(item.label + item.title).includes(term));
    bookGrid.replaceChildren(...matches.map(createBookCard));
    $('#count').textContent = matches.length + ' 本教材';
    $('#empty').hidden = matches.length > 0;
    return;
  }
  const cards = [];
  let count = 0;
  for (const unit of book.units) {
    const match = normalize(unit.label + unit.title).includes(term);
    const lessons = match ? unit.lessons : unit.lessons.filter(l =>
      normalize('第' + l.number + '课' + l.title).includes(term));
    if (!match && !lessons.length) continue;
    cards.push(createUnitCard(unit, lessons));
    count += lessons.length;
  }
  unitGrid.replaceChildren(...cards);
  $('#count').textContent = unitCount(cards.length, count);
  $('#empty').hidden = cards.length > 0;
}

const buttons = document.querySelectorAll('[data-view]');
function setView(view) {
  unitGrid.classList.toggle('list', view === 'list');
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
