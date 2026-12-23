---
title: U校园刷时长：从零开始的挂机教程（2026 实测重写版）
date: 2026-12-19 21:40:00
updated: 2026-12-23 22:30:00
categories:
  - 技术
---

<link rel="stylesheet" href="/css/post-2026-12-19-shuapao.css">

<div class="sp-meta">
<div><span class="k">适用</span><span class="v">U校园 5.0 · 读写 / 视听说</span></div>
<div><span class="k">系统</span><span class="v">Windows 10 / 11 + Chrome</span></div>
<div><span class="k">工具</span><span class="v">UnipusAuto.exe（单文件，带图形界面）</span></div>
<div><span class="k">用时</span><span class="v">首次 10 分钟，之后点一下就开始</span></div>
</div>

<p class="sp-lead">程序只干一件事：把还没到 20 分 20 秒的必修小节，一节一节整页跳过去，停够时间再跳下一节。下面从下载写到整夜挂着。先记住一条：在页面里点目录换小节不算换，平台的账只记在「整页打开那一刻地址栏里那一节」上。</p>

## 它做什么

- 自动找出每本书里没到 1220 秒的**必修**小节，逐个跳过去、停够、再换下一个，一直循环。
- 不做题、不交作业、不改成绩、不加速。

## 一、平台怎么记账

<div class="sp-flow plain">
<div class="fi">
<span class="n">01</span>
<svg viewBox="0 0 24 24"><path d="M5 4.5h11l3 3V19.5H5z"/><path d="M8 9.5h8M8 13h8M8 16.5h5"/></svg>
<span class="t">账跟着地址走</span>
<span class="d">记到「整页打开时」那一节上</span>
</div>
<div class="fi">
<span class="n">02</span>
<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.6"/><path d="M12 8v4.4l3 1.8"/></svg>
<span class="t">只算停留</span>
<span class="d">页面在前台待着就计，与音频无关</span>
</div>
<div class="fi">
<span class="n">03</span>
<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="12" rx="1.6"/><path d="M8 20h8M12 17v3"/></svg>
<span class="t">必修才算</span>
<span class="d">非必修停一整夜也是 0</span>
</div>
</div>

三条，都影响操作方式：

1. **账记在「整页加载时 URL 里的那一节」上。** 在左边目录点一下，浏览器只改了地址栏 `#` 后面那段，没有重新加载，时长仍记在最初那一节。做过一次 22 分钟的对照：目标节 0 秒没动，原来那节涨了 300 秒。要换账本只能整页跳转——地址里加一个随机的 `&_r=` 数字，逼浏览器重新加载。
2. **计时看的是「这一节必修 + 页面在前台」，跟有没有点播放无关。** 有个单元整页是纯文字练习，一个音频都没有，照样按分钟涨。
3. **倍速无效，多标签摊薄，最小化和切走归零。** 十个标签合计约 1.1 倍，单页掉到 0.1–0.15 倍。

所以：**点目录没用，换节必须整页跳。** 下面程序就是这么做的。

## 二、准备（约 5 分钟）

除了 Chrome 和学校的 U校园 账号，不需要装任何东西。

### 2.1 下载程序

到仓库的 Releases 页面下载 `UnipusAuto.exe`（约 63 MB，单文件，免安装）：

- [github.com/AhPasT/unipus-auto/releases](https://github.com/AhPasT/unipus-auto/releases/latest)

放在桌面或者任意文件夹双击就能开。第一次运行会被 SmartScreen 拦一下：点「更多信息」→「仍要运行」。程序没有签名，这是正常现象。

### 2.2 开一个专用的 Chrome

界面左边有个「启动 Chrome（防节流参数）」按钮，点它开出来的窗口带这些参数：

```plaintext
--user-data-dir=C:\u5auto
--remote-debugging-port=9222
--autoplay-policy=no-user-gesture-required
--disable-background-timer-throttling
--disable-backgrounding-occluded-windows
--disable-renderer-backgrounding
--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling
--no-first-run --no-default-browser-check
```

这是个全新的 Chrome：没有书签、没有扩展、没有历史记录，跟平时的浏览器互不干扰。登录状态单独存在 `C:\u5auto`，登一次以后不用再登。

### 2.3 登录并打开一小节

在这个新窗口里：

1. 地址栏输入 `ucontent.unipus.cn`，回车。
2. 用学校账号密码登录（会跳一次 `sso.unipus.cn`，正常）。
3. 进「我的课程」→ 点开**读写教程1**（或任意一本）。
4. 左边目录点开 Unit 1 → 点**任意一个**小节，能看到课文、题目或音频就行。

内容显示出来了就到位。别关这个窗口，也别关这个标签。

## 三、手动查一次缺口（可选）

程序里点「查缺口」就够了。想自己在浏览器里核一遍，回到课程那一节，按 `F12` 打开开发者工具 → **Console**（控制台），粘下面整段，回车。

不用填任何 ID，课程号和账号它会从页面已发过的请求里读。

```js
(async function () {
  var m = location.search.match(/courseResourceId=(\d+)/);
  if (!m) { console.log('先打开课程里的任意一小节'); return; }
  var cid = m[1], appu = null, sso = null;
  performance.getEntriesByType('resource').forEach(function (e) {
    var a = e.name.match(/appUserId=(\d+)/); if (a && !appu) appu = a[1];
    var s = e.name.match(/ssoId=([0-9a-f]{32})/); if (s && !sso) sso = s[1];
  });
  if (!appu) { console.log('读不到账号信息：先在左边目录点一下任意单元，再粘一次'); return; }
  var base = 'https://uai.unipus.cn/api/tla/learningDetail/studyRecord/';
  var h = { credentials: 'include' };
  var t = await (await fetch(base + 'totalAndUnitSituation/?id=' + cid + '&appUserId=' + appu, h)).json();
  var us = (t.value && t.value.unitList) || [];
  var out = [];
  for (var i = 0; i < us.length; i++) {
    var u = us[i];
    var d = await (await fetch(base + 'unitTaskSituation?nodeId=' + u.nodeId + '&id=' + cid +
      '&appUserId=' + appu + (sso ? '&ssoId=' + sso : ''), h)).json();
    (function walk(n) {
      if (!n) return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      var ch = n.children || n.list || [];
      if (n.duration !== undefined && !ch.length && n.required) {
        out.push({ name: (n.name || '').trim(), sec: n.duration });
      }
      ch.forEach(walk);
    })(d.value);
  }
  var gapAll = 0, bad = 0;
  out.forEach(function (l) {
    var g = Math.max(0, 1220 - l.sec); gapAll += g; if (g) bad++;
    console.log((l.name + '                      ').slice(0, 22) + String(l.sec).padStart(5) + ' 秒  差 ' + Math.round(g / 60) + ' 分');
  });
  console.log('—— 必修 ' + out.length + ' 片，未达标 ' + bad + ' 片，合计缺口 ' + Math.round(gapAll / 60) + ' 分钟');
})()
```

输出长这样，数字是你自己的：

```plaintext
Words in use          4123 秒  差 0 分
Learning              1893 秒  差 0 分
Banked cloze           180 秒  差 17 分
Expressions in use      62 秒  差 19 分
—— 必修 82 片，未达标 31 片，合计缺口 525 分钟
```

「差 0 分」的已达标，不用管。最后一行合计就是你这条书要挂的总量。

> 提示「读不到账号信息」：在左边目录点一下任意单元，让它重拉一次数据，再粘一遍。

## 四、跑起来

回到程序主界面，从左到右按顺序点一遍就行。

### 4.1 自检

点「自检」。它在日志里报三件事：Chrome 调试口通不通、当前标签是不是课程页、脚本在不在。三项都绿了再往下。

右上角那盏状态灯每 4 秒刷一次：**端口 9222 已连接 · 页面 1 个** 就是好了；显示「未连接」说明 Chrome 不是用这个程序开的，全关掉重来。

### 4.2 查缺口

点「查缺口」。日志会逐片列出这门课每个必修小节已有多少秒、还差多少分钟，最后给一行合计：

```plaintext
Words in use          4123 秒  差 0 分
Learning              1893 秒  差 0 分
Banked cloze           180 秒  差 17 分
Expressions in use      62 秒  差 19 分
—— 必修 82 片，未达标 31 片，合计缺口 525 分钟
```

「差 0 分」的已达标，不用管。最后一行合计就是这门课要挂的总量。

### 4.3 勾课开跑

1. 左栏勾上要跑的书：读写 1 / 视听说 1 / 视听说 2，可以只勾一门。
2. 目标秒数保持 `1220`（20 分 20 秒，平台达标线）。
3. 点蓝色的「开始补时长」。

程序会自己找没达标的小节，整页跳过去，停够 20 分半，回读一次确认涨了，再跳下一节。一门跑完自动接下一门。要停就点「停止」。

日志里认这几行就知道在正常工作：

```plaintext
[10:20:41] 第 1 轮 | 这本 82 片必修 | 当前片已 1191 秒 | 还差 525 分钟
[10:20:41] 跳到：Practicing（现在 1191 秒）
[10:42:12] n21 已达标 1236 秒
```

### 4.4 看台账

每次回读都会往 `credit.csv` 里记一行，路径在程序日志的第二行，一般在：

```plaintext
%LOCALAPPDATA%\unipus-auto\credit.csv
```

一行是「时间, 读写1, 视听说1, 视听说2, 合计缺口分钟」。隔一小时看两次，数字在减就是在入账；连着两次一模一样，多半是掉登录了，回 Chrome 里看一眼。

### 4.5 不想用界面

仓库里是同一个脚本，命令行也能跑。把仓库里的 `unipus-auto.ps1` 下到本地，在 PowerShell 里：

```powershell
powershell -ExecutionPolicy Bypass -File .\unipus-auto.ps1 check    # 只看缺口
powershell -ExecutionPolicy Bypass -File .\unipus-auto.ps1 run      # 开始补
powershell -ExecutionPolicy Bypass -File .\unipus-auto.ps1 run -Once # 只跳一节，试水
```

完整参数和判读写在仓库的 [docs/教程.md](https://github.com/AhPasT/unipus-auto/blob/main/docs/%E6%95%99%E7%A8%8B.md)。

## 五、挂机时要配合的三件事

1. **别锁屏、别让显示器睡着。** 锁屏等于页面不可见，不进账。
2. **浏览器窗口别最小化、别关。** 被别的窗口完全盖住也可能停，拉到最前或丢到第二块屏。
3. **只开一个标签。** 多开是摊薄，不是叠加。

防休眠用下面这段：在 `D:\u5` 建 `keep-awake.ps1`，右键 →「使用 PowerShell 运行」，窗口留着。

```powershell
$sig = @'
using System;
using System.Runtime.InteropServices;
public class Power {
    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    public static extern uint SetThreadExecutionState(uint esFlags);
}
'@
if (-not ("Power" -as [type])) { Add-Type -TypeDefinition $sig }

# ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
$flags = [uint32]"0x80000000" -bor [uint32]"0x00000001" -bor [uint32]"0x00000002"

Write-Host "[keep-awake] 已启动，Ctrl+C 或关闭窗口停止。"
while ($true) {
    [void][Power]::SetThreadExecutionState($flags)
    Start-Sleep -Seconds 30
}
```

跑完记得关，不然电脑一直不睡。

## 六、出问题了查这张表

<div class="err">
<div class="row"><span class="e">双击 exe 没反应 / 被拦</span><span class="c">SmartScreen 或杀软误报（程序没签名）</span><span class="f">「更多信息」→「仍要运行」，或加进信任</span></div>
<div class="row"><span class="e">自检报「端口未连接」</span><span class="c">Chrome 不是用程序开的，或已经关掉</span><span class="f">点「启动 Chrome」，重新登一次</span></div>
<div class="row"><span class="e">自检报「页面 0 个」</span><span class="c">没有打开课程小节</span><span class="f">在 Chrome 里点开任意一节，再自检</span></div>
<div class="row"><span class="e">查缺口报「读不到账号」</span><span class="c">页面还没发过学习记录的请求</span><span class="f">在左边目录点一下任意单元，再查一次</span></div>
<div class="row"><span class="e">时长完全不涨</span><span class="c">掉登录（地址跳到 sso.unipus.cn），或窗口在后台</span><span class="f">重新登录，拉前台，再点开始</span></div>
<div class="row"><span class="e">涨得比墙钟慢很多</span><span class="c">窗口被挡/最小化，或被系统判为遮挡</span><span class="f">拉到最前，关掉挡它的窗口</span></div>
<div class="row"><span class="e">点目录换了小节，时长记在上一节</span><span class="c">只改了 hash，页面没重新加载</span><span class="f">必须整页跳（程序就是这么干的）</span></div>
<div class="row"><span class="e">某一片死活不涨，程序一直跳过</span><span class="c">这节不是必修，或平台这一节不计时</span><span class="f">别死磕，让它跳过，去赚能赚的</span></div>
<div class="row"><span class="e">音频放完了时长没动</span><span class="c">计时按停留算，不认播放进度</span><span class="f">别动倍速，放着就行</span></div>
</div>

## 七、要挂多久

一本读写约 82 片必修，每片 20 分 20 秒，合计约 27 小时前台停留；三本接近 56 小时。一晚 10 小时、入账 0.8–1.1 倍，能推 25–30 片。

想快只有两条：提前开始，或者接受有些小节拿不满。

## 参数

| 项目 | 值 | 说明 |
| --- | --- | --- |
| 目标秒数 | 1220 秒 | 每片达标线，20 分 20 秒，界面上可改 |
| 每片停留 | 约 1290 秒 | 多停 70 秒抵结算延迟 |
| 换页方式 | 整页跳转 + `&_r=` | 只改 hash 不换账本 |
| 调试端口 | 9222 | Chrome 远程调试口，界面里可改 |
| 最长运行 | 180 分钟 | 超时自动停，防止挂忘了 |
| 会话有效期 | 约 2 小时 | 过期跳 sso，表现为「播着但数字不动」 |
| 入账速率 | 0.8–1.1 倍 | 前台单页，个别页更快 |
| 并行叠加 | 不成立 | 十个标签合计约 1.1 倍 |

<p class="sp-end">三步：下载 exe → 点「启动 Chrome」登录 → 勾课点「开始补时长」。卡住先看第六节的表。</p>

<p class="sp-cap">参考</p>
<ol class="sp-ref">
<li><span>01</span><a href="https://github.com/AhPasT/unipus-auto" target="_blank" rel="noopener">GitHub · unipus-auto（程序与源码）</a></li>
<li><span>02</span><a href="https://github.com/AhPasT/unipus-auto/releases/latest" target="_blank" rel="noopener">Releases · UnipusAuto.exe 下载</a></li>
<li><span>03</span><a href="https://chromedevtools.github.io/devtools-protocol/" target="_blank" rel="noopener">Chrome DevTools Protocol（程序靠它整页跳转）</a></li>
<li><span>04</span><a href="https://developer.mozilla.org/zh-CN/docs/Web/API/Page_Visibility_API" target="_blank" rel="noopener">MDN · Page Visibility API（后台标签为何不计时）</a></li>
<li><span>05</span><a href="https://uai.unipus.cn" target="_blank" rel="noopener">U校园智慧教学云平台</a></li>
</ol>
