# 高中历史课件库

目前只收录《经济与社会生活》第一单元、第二单元，共 6 课。点击封面从单元开头授课，点击课名直达该课。左上角箭头返回课件库。按 `/` 聚焦当前教材的搜索框。

## 预览和上传

- 本地打开 [dist/index.html](dist/index.html)。保留整个 dist 目录，首页只加载目录和封面，选课时才加载对应 HTML。
- 在腾讯云 Makers 选择「创建项目 → 直接上传」，上传 `history-makers.zip`。入口 index.html 在压缩包根目录。以后更新时在原项目中创建新部署，上传重新生成的完整 ZIP。参见[腾讯云直接上传说明](https://cloud.tencent.com/document/product/1552/127371)。
- 如果计划用 Git 自动部署，可从一开始选择 Git 接入，构建命令用 `npm run build`，输出目录为 `dist`。腾讯云文档说明，直接上传的项目改用 Git 接入需要新建项目。

## 修改课件

使用 Node.js 18 或更高版本，无第三方依赖。在项目目录运行以下命令，打包使用本机的 zip 命令。

```sh
npm run build     # 重新生成 dist，替换之前的构建产物
npm run package   # 重新构建并生成上传包
```

只改源文件。直接编辑 dist 会在下次构建时丢失修改。

| 位置 | 维护内容 |
| --- | --- |
| books/economy/book.json | 教材、单元顺序、课号和标题 |
| books/economy/unit-01.html、unit-02.html | 两份独立课件，可直接替换同名源文件 |
| books/economy/同名.webp | 可选封面，当前选自对应课件的教材插图 |
| src/index.html、library.css、library.js | 目录页面、搜索、卡片和列表视图 |
| src/course.js | 在分课模板的发布副本中提供返回入口和页内链接 |
| scripts/build.mjs | 校验课次，生成目录，按清单收集文件并打包 |

## 扩充目录

1. 在教材目录放入新的单文件 HTML，可选配同名 WebP。文件名使用小写字母、数字和连字符。保持已有文件名稳定，方便重复使用链接。
2. 在该教材 book.json 的 units 数组中照现有结构增加一项。id 填文件名去掉扩展名的部分，label 为单元序号，title 为单元标题。lessons 逐条填写数字课号 number 和课名 title。教材内课号不可重复。
3. 沿用当前分课模板时保留 `<section class="slide" id="页面标识" data-chapter="课号">` 的属性顺序、`.top .brand` 和 `openSlide`。构建时会自动选取各课首个页面。其他独立 HTML 可以省略 lessons，仅提供封面入口，使用浏览器后退回目录。只收录可信且资源内嵌的 HTML。
4. 执行 `npm run package`。打开 dist 首页，核对单元数、课次、跳转和小结，确认后上传。
5. 增加教材时，在 books 下建立另一个英文标识目录，放入对应的 book.json 和课件。构建时自动发现，存在多本教材时首页显示教材选择框。

课件不需要数据库和服务器端接口。原课件的作答记录仍由当前浏览器保存，更换设备或从本地切换到线上时不会自动同步。
