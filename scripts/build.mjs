import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { findSlides, renderUnitContent } from './content.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => readFileSync(path, 'utf8');
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(id);
const named = item => [item.label, item.title].every(s => typeof s === 'string' && s.trim());
const files = new Map();
const bookIds = new Set();

const lessonScript = '<script type="application/json" id="lesson">';
const lessonMarker = lessonScript + '{{lesson-data}}</script>';
const imageTypes = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp' };

// 单元源码里的图片为独立文件，发布时内嵌，便于离线打开原课件。
function embedLessonData(template, directory, publicStem) {
  const path = directory + '/lesson.json';
  if (!existsSync(path)) {
    assert(!template.includes('{{lesson-data}}'), path + ' 缺少课件数据');
    return template;
  }

  assert(template.includes(lessonMarker), path + ' 缺少模板数据位置');
  const lesson = JSON.parse(read(path));
  const images = lesson?.images;
  assert(images && typeof images === 'object' && !Array.isArray(images), path + ' images 应为对象');
  for (const [id, file] of Object.entries(images)) {
    const match = typeof file === 'string' && /^images\/[a-z0-9_-]+\.(webp|jpe?g|png)$/i.exec(file);
    assert(match, path + ' 图片路径有误 ' + id);
    const imagePath = directory + '/' + file;
    assert(existsSync(imagePath), imagePath + ' 缺少图片文件');
    const mime = imageTypes[match[1].toLowerCase()];
    images[id] = 'data:image/' + mime + ';base64,' + readFileSync(imagePath).toString('base64');
  }
  // 视频单独发布，点击播放时再加载，避免把整段视频写进课件 HTML。
  for (const [id, file] of Object.entries(lesson.videos ?? {})) {
    assert(validId(id) && file === 'videos/' + id + '.mp4', path + ' 视频路径有误 ' + id);
    const output = publicStem + '-' + id + '.mp4';
    assert(!files.has(output), output + ' 视频重复');
    files.set(output, readFileSync(directory + '/' + file));
    lesson.videos[id] = './' + output.split('/').at(-1);
  }
  const json = JSON.stringify(lesson).replace(/</g, '\\u003c');
  return template.replace(lessonMarker, () => lessonScript + json + '</script>');
}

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

function book(directory) {
  const base = 'books/' + directory;
  const data = JSON.parse(read(base + '/book.json'));
  const id = data.id ?? directory;
  assert(validId(id), base + ' 需要在 book.json 指定英文 id');
  assert(named(data) && data.units?.length, base + ' 教材信息不完整');
  assert(!bookIds.has(id), base + ' 教材 id 重复 ' + id);
  bookIds.add(id);
  const publicBase = 'books/' + id;
  const numbers = new Set();
  for (const unit of data.units) {
    assert(validId(unit.id) && named(unit), base + ' 单元信息有误');
    const filename = unit.source ?? unit.id;
    assert(typeof filename === 'string' && filename.trim() === filename && filename &&
      !filename.startsWith('.') && !filename.endsWith('.') && filename !== '_cover' &&
      !/[\\/:*?"<>|\u0000-\u001f]/.test(filename), base + ' 单元源文件名有误 ' + unit.id);
    const stem = base + '/' + filename;
    const inDirectory = statSync(stem, { throwIfNoEntry: false })?.isDirectory();
    const source = inDirectory ? stem + '/index.html' : stem + '.html';
    const publicStem = publicBase + '/' + unit.id;
    unit.href = publicStem + '.html';
    assert(!files.has(unit.href), stem + ' 单元重复');
    unit.lessons ??= [];
    assert(Array.isArray(unit.lessons), stem + ' 课次应为数组');
    const contentPath = inDirectory ? stem + '/content.json' : stem + '.content.json';
    const content = existsSync(contentPath) ? JSON.parse(read(contentPath)) : undefined;
    const template = inDirectory ? embedLessonData(read(source), stem, publicStem) : read(source);
    const rendered = renderUnitContent(template, content, unit.id, contentPath);
    files.set(unit.href, adapt(rendered, unit, source, numbers));
    const cover = inDirectory ? stem + '/images/cover.webp' : stem + '.webp';
    if (existsSync(cover)) {
      unit.cover = publicStem + '.webp';
      files.set(unit.cover, readFileSync(cover));
    }
  }
  const cover = base + '/_cover.webp';
  if (existsSync(cover)) {
    data.cover = publicBase + '/_cover.webp';
    files.set(data.cover, readFileSync(cover));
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
