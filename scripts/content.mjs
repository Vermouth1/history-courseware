import assert from 'node:assert/strict';

const slidePattern = /<section class="slide" id="([^"]+)" data-chapter="(\d+)"/g;
const fieldPattern = /\{\{text:([a-z][a-z0-9-]*)\}\}/g;
const stagePattern = /(<main id="stage">)([\s\S]*?)(<\/main>)/;

export function findSlides(html) {
  return [...html.matchAll(slidePattern)].map(([, id, lesson]) => ({
    id, lesson: Number(lesson)
  }));
}

const escapeText = value => value.replace(/[&<>]/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;'
})[char]);

// The template owns markup and interactions. Content values are plain text.
// The same renderer can publish JSON from a future editor or today's files.
export function renderUnitContent(template, content, unitId, source) {
  if (content === undefined) {
    assert(!template.includes('{{text:'), source + ' 缺少配套的 .content.json');
    return template;
  }
  assert(content?.schemaVersion === 1, source + ' 不支持此 schemaVersion');
  assert.equal(content.unitId, unitId, source + ' 单元编号不匹配');
  assert(Array.isArray(content.pages), source + ' pages 应为数组');

  const stage = stagePattern.exec(template);
  assert(stage, source + ' 缺少课件正文');
  const [fullStage, open, body, close] = stage;
  const before = template.slice(0, stage.index);
  const after = template.slice(stage.index + fullStage.length);
  const slides = [...body.matchAll(slidePattern)];
  assert(slides.length && content.pages.length === slides.length, source + ' 页面数量与模板不一致');
  assert(![before, body.slice(0, slides[0].index), after].some(part => part.includes('{{text:')),
    source + ' 文本字段须放在课件页面内');

  const usedPages = new Set();
  const rendered = slides.map((slide, index) => {
    const [, id, lesson] = slide;
    const page = content.pages[index];
    const where = source + ' → ' + id;
    assert(!usedPages.has(id), where + ' 页面编号重复');
    usedPages.add(id);
    assert(page?.id === id && page.lesson === Number(lesson), where + ' 页面编号或课次与模板不一致');
    assert(page.fields && typeof page.fields === 'object' && !Array.isArray(page.fields),
      where + ' fields 应为对象');

    const markup = body.slice(slide.index, slides[index + 1]?.index);
    const keys = new Set();
    const renderedPage = markup.split(fieldPattern).map((part, i) => {
      if (i % 2 === 0) {
        assert(!part.includes('{{text:'), where + ' 文本字段标记有误');
        return part;
      }
      assert(Object.hasOwn(page.fields, part), where + ' 缺少字段 ' + part);
      const value = page.fields[part];
      assert(typeof value === 'string', where + ' 字段必须为字符串 ' + part);
      assert(part !== 'title' || value.trim(), where + ' 标题不能为空');
      keys.add(part);
      return escapeText(value);
    }).join('');
    assert(keys.size && Object.keys(page.fields).every(key => keys.has(key)),
      where + ' 文本字段与模板不一致');
    return renderedPage;
  });

  return before + open + body.slice(0, slides[0].index) + rendered.join('') + close + after;
}
