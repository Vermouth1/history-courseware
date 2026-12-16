import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { findSlides, renderUnitContent } from './content.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => readFileSync(path, 'utf8');
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(id);
const named = item => [item.label, item.title].every(s => typeof s === 'string' && s.trim());
const files = new Map();

// 按现有课件的章节标签定位课次。普通单页 HTML 可省略 lessons。
function adapt(html, unit, path, usedNumbers) {
  assert(/<\/body>/i.test(html), path + ' 缺少 </body>');
  if (!unit.lessons.length) return html;
  assert(html.includes('function openSlide(') && html.includes('class="brand"'), path + ' 与分课模板不符');
  const slides = findSlides(html);
  const chapters = new Map();
  for (const { id, lesson } of slides) {
    assert(validId(id), path + ' 页面标识错误 ' + id);
    if (!chapters.has(lesson)) chapters.set(lesson, id);
  }
  assert.equal(new Set(slides.map(slide => slide.id)).size, slides.length, path + ' 页面标识重复');
  for (const lesson of unit.lessons) {
    const n = lesson.number;
    assert(Number.isInteger(n) && n > 0 && lesson.title?.trim(), path + ' 课次或标题有误');
    assert(!usedNumbers.has(n), path + ' 课次重复 ' + n);
    assert(chapters.has(n), path + ' 找不到第 ' + n + ' 课');
    usedNumbers.add(n);
    lesson.start = chapters.get(n);
  }
  assert.equal(chapters.size, unit.lessons.length, path + ' 课次与目录不一致');
  return html.replace(/<\/body>/i, '<script src="../../course.js"></script></body>');
}

function book(id) {
  const base = 'books/' + id;
  const data = JSON.parse(read(base + '/book.json'));
  assert(validId(id) && named(data) && data.units?.length, base + ' 教材信息不完整');
  const numbers = new Set();
  for (const unit of data.units) {
    assert(validId(unit.id) && named(unit), base + ' 单元信息有误');
    const stem = base + '/' + unit.id;
    unit.href = stem + '.html';
    assert(!files.has(unit.href), stem + ' 单元重复');
    unit.lessons ??= [];
    assert(Array.isArray(unit.lessons), stem + ' 课次应为数组');
    const contentPath = stem + '.content.json';
    const content = existsSync(contentPath) ? JSON.parse(read(contentPath)) : undefined;
    const rendered = renderUnitContent(read(unit.href), content, unit.id, contentPath);
    files.set(unit.href, adapt(rendered, unit, unit.href, numbers));
    if (existsSync(stem + '.webp')) {
      unit.cover = stem + '.webp';
      files.set(unit.cover, readFileSync(unit.cover));
    }
  }
  return { ...data, id };
}

const books = readdirSync('books', { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name).sort().map(book);
assert(books.length, '没有找到教材');
files.set('catalog.js', 'window.courseBooks = ' + JSON.stringify(books) + ';\n');
for (const name of ['index.html', 'library.css', 'library.js', 'course.js']) {
  files.set(name, read('src/' + name));
}

// 校验通过后才重建发布目录。只发布登记过的资源。
rmSync('dist', { recursive: true, force: true });
for (const {id} of books) mkdirSync('dist/books/' + id, {recursive:true});
for (const [name, contents] of files) writeFileSync('dist/' + name, contents);
console.log(books.length + ' 本教材，' + books.flatMap(b => b.units).length + ' 个单元，' + files.size + ' 个静态文件');
if (process.argv.includes('--zip')) {
  const archive = 'history-makers.zip';
  rmSync(archive, {force: true});
  execFileSync('zip', ['-Xq', '../' + archive, ...files.keys()], {cwd:'dist'});
  console.log(archive);
}
