# PasT.

> Progress, autonomy, sanguinity, Thinking.

个人站点：[ahpast.top](https://ahpast.top)。纸白单轴编辑部版式——一列正文、一条轴线，字标 `PasT.` 承担整站的身份与动效。

![桌面 1440×900 与移动 390×844 首屏](images/showcase/showcase.png)

## 版式

- **单轴**：正文只占一条可读宽度，日期、标签、序号沿轴线左对齐，右侧留给留白，不做卡片堆叠。
- **明暗双模**：纸白与墨黑共用一套 CSS 变量，`prefers-color-scheme` 决定默认值，顶栏按钮可手动覆盖，整站同步切换，包括日记里单独写的样式。
- **字标**：`P`、`T` 先收拢，滑开，小写 `as` 淡入，句点最后落下。`as` 用更淡的颜色和更轻的字重，与正文拉开层级，不抢主字符。
- **加载**：先占满屏幕，动画收束后缩到左上角，把版面让出来，内容在同一帧接管，中间不留白屏。
- **日记**：单篇日记可以挂自己的样式与交互（雨、雪、星轨、音频、视频），作用域限定在该篇，不污染其他页面。

## 页面

| 路径 | 内容 |
| --- | --- |
| `/` | 首页：字标、介绍、三个外链、精选日记、写作列表 |
| `/2026/…` | 文章，按 `年/月/日/标题` 组织 |
| `/diary/` | 日记列表 |
| `/archives/` | 归档 |
| `/about/` | 关于 |
| `/memories/` | 影集 |
| `/resources/` | 资源 |

## 技术

- Hexo 7，无前端框架。样式与交互是原生 CSS 变量加普通脚本，没有打包步骤。
- 主题 `themes/solar`：`source/css/past.css` 是唯一样式真相，`source/js/past.js` 负责字标序列、加载过渡、明暗切换。
- 部署到 GitHub Pages，前置 Cloudflare：HTML 边缘缓存 1 小时、浏览器 5 分钟，发布后由脚本主动清缓存。

## 本地

```bash
npm install
npx hexo server      # http://localhost:4000
npx hexo generate    # 输出到 public/
```

## 发布

双击 `发布.bat`，一条命令跑完四步：

1. `hexo clean` → `hexo generate`，约 478 个文件、1.5 秒
2. `hexo deploy`，走 SSH over 443 推 `main`
3. 轮询线上首页，确认 GitHub Pages 已经换成新版本（最多等 7 分钟）
4. 清 Cloudflare 全部边缘缓存，回读 `cf-cache-status` 验证

第 3 步不能省：Pages 构建要 90 秒左右，早清缓存只会把旧内容重新缓存一小时。

清缓存需要 `D:\Blog\.cf-token`（Zone → Cache Purge、Zone → Zone Read，权限限定在 `ahpast.top`），也可以用环境变量 `CF_TOKEN` 覆盖。

## 结构

```
source/
  _posts/        文章
  diary/         日记，可按篇附带 css / js / 图片 / 音频
  about/         关于
  memories/      影集
  resources/     资源
  images/        站点图片
themes/solar/    主题
scripts/         生成期脚本
```

## 分支

`hexo-source` 放源码，`main` 放构建产物，GitHub Pages 从 `main` 读取。直接改 `main` 会在下次发布时被覆盖。旧的 Actions 构建流程已经停用，发布只走本地脚本。

---

© PasT. 2026
