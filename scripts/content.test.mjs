import assert from 'node:assert/strict';
import test from 'node:test';
import { renderUnitContent } from './content.mjs';

const template = '<main id="stage">' +
  '<section class="slide" id="intro" data-chapter="1"><h1>{{text:title}}</h1>' +
  '<p>{{text:paragraph-1}}</p></section></main><script>openSlide("intro")</script>';
const content = {
  schemaVersion: 1,
  unitId: 'unit-01',
  pages: [{ id: 'intro', lesson: 1, fields: { title: '课堂导入', 'paragraph-1': '正文' } }]
};
const render = (data, html = template) => renderUnitContent(html, data, 'unit-01', 'test.content.json');

test('发布修改后的正文，保留原模板结构和脚本', () => {
  const draft = structuredClone(content);
  draft.pages[0].fields['paragraph-1'] = '修改后的课堂导语';
  assert.equal(render(draft),
    template.replace('{{text:title}}', '课堂导入').replace('{{text:paragraph-1}}', '修改后的课堂导语'));
});

test('用户输入按文本发布', () => {
  const draft = structuredClone(content);
  draft.pages[0].fields.title = '</h1><script>alert(1)</script> & 知识点';
  assert.match(render(draft), /<h1>&lt;\/h1&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; 知识点<\/h1>/);
});

test('拒绝字段丢失、过期字段和课次错配', () => {
  const draft = structuredClone(content);
  delete draft.pages[0].fields['paragraph-1'];
  assert.throws(() => render(draft), /缺少字段/);
  draft.pages[0].fields = { ...content.pages[0].fields, 'old-field': '旧字段' };
  assert.throws(() => render(draft), /文本字段与模板不一致/);
  draft.pages[0].fields = { ...content.pages[0].fields };
  draft.pages[0].lesson = 2;
  assert.throws(() => render(draft), /页面编号或课次与模板不一致/);
});

test('兼容独立 HTML 并在内容文件缺少时停止构建', () => {
  const independent = '<main>独立课件</main>';
  assert.equal(render(undefined, independent), independent);
  assert.throws(() => render(undefined), /缺少配套/);
  assert.throws(() => render({ ...content, schemaVersion: 2 }), /不支持此 schemaVersion/);
});
