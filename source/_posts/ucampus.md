---
title: U校园刷时长：从零开始的挂机教程（2026 实测重写版）
date: 2026-12-19 21:40:00
updated: 2026-12-21 10:30:00
categories:
  - 技术
---

<link rel="stylesheet" href="/css/post-2026-12-19-shuapao.css">

<div class="sp-meta">
<div><span class="k">适用</span><span class="v">U校园 5.0 · 读写 / 视听说</span></div>
<div><span class="k">系统</span><span class="v">Windows 10 / 11 + Chrome</span></div>
<div><span class="k">工具</span><span class="v">Chrome 调试口 + PowerShell 脚本</span></div>
<div><span class="k">用时</span><span class="v">首次 30 分钟，之后双击就跑</span></div>
</div>

<p class="sp-lead">这篇是写给「什么都不会」的人的：从建文件夹、开 Chrome，到脚本整夜跑，每一步都写清楚该点什么、该看到什么字样。上一版教程里有个致命错误——以为在页面里点目录换小节，时长就会跟着记过去。实测是不行的：平台的账只认「整页打开那一刻，地址栏里那一节」。所以这一版换成了整页跳转的做法，代码也是重新写过、在这台机器上跑通的。全程 1× 播放，不改课程内容，不提交答案。</p>

## 这份教程能替你做什么

- 会做的：自动找出每本书里还没到 20 分 20 秒的**必修**小节，一节一节跳过去，停够时间，再跳下一节，整夜循环。
- 不会做的：做题、交作业、改成绩、加速。成绩那一栏脚本根本碰不到。

## 一、先明白平台怎么记账（5 分钟，决定后面所有操作）

这三条是实测出来的，跟网上大部分脚本的假设不一样。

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

具体一点：

1. **账本绑在「整页加载时 URL 里的那一节」上。** 你在页面左边点目录换小节，浏览器并没有重新加载，只是改了地址栏的 `#` 后面那段——时长依然记在最初那一节头上。我试过一次：在一节上停了 22 分钟，目标那一节 0 秒没动，原来那一节涨了 300 秒。所以要换账本，只能**整页跳转**（地址里带一个随机的 `&_r=` 数字，让浏览器重新加载）。
2. **计时只看「这一节是必修 + 页面在前台」，跟你有没有点播放、音频播到第几秒无关。** 我有一本书的第一单元整页都是纯文字练习，一个音频都没有，照样一分一分地涨。
3. **倍速无效，多标签互相摊薄，最小化或切走归零。** 开十个标签合计大约只有 1.1 倍，单页被摊到 0.1–0.15 倍。老实开一个。

第 1 条是这份教程和网上大多数脚本最大的差别。**点目录没用，必须整页跳。**

## 二、准备（第一次做，跟着点，约 15 分钟）

### 2.1 建一个工作目录

在 D 盘（或任意盘）新建文件夹 `D:\u5`。后面所有文件都放这里，好找。

### 2.2 放一个 `start-chrome.bat`

在 `D:\u5` 里右键 → 新建 → 文本文档 → 名字改成 `start-chrome.bat`（**要把 `.txt` 后缀删掉**，会提示「改变扩展名可能导致不可用」，点「是」）。用记事本打开，粘进去：

```bat
@echo off
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" ^
 --user-data-dir=C:\u5auto ^
 --remote-debugging-port=9222 ^
 --autoplay-policy=no-user-gesture-required ^
 --disable-background-timer-throttling ^
 --disable-backgrounding-occluded-windows ^
 --disable-renderer-backgrounding ^
 --disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling ^
 --no-first-run --no-default-browser-check
```

保存，双击它。会出现一个**全新的 Chrome 窗口**：没有你的书签、没有扩展、没有历史记录——这是故意的，它跟平时用的浏览器完全隔离，登录状态单独存一份在这里（`C:\u5auto`），以后不用每次重新登。

> 双击后一闪就没了、什么都没开？说明 Chrome 不在那个路径。右键桌面上的 Chrome 图标 → 属性 → 把「目标」框里引号包住的那段路径（例如 `"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"`）复制出来，替换 bat 里的那一行。

### 2.3 登录，并打开任意一小节

就在这个新窗口里：

1. 地址栏输入 `ucontent.unipus.cn`，回车。
2. 用学校给的账号密码登录（会跳一次 `sso.unipus.cn`，正常）。
3. 登录后进「我的课程」→ 点开**读写教程1**（或任意一本）。
4. 左边目录里点开 Unit 1 → 点**任意一个**小节（能看到课文、题目或音频就行）。

看到这一节的内容正常显示出来了，这一步就完成了。**别关这个窗口，也别关这个标签。**

### 2.4 确认脚本连得上（30 秒）

在同一个窗口新开一个标签，地址栏输入：

```
http://127.0.0.1:9222/json/version
```

- 看到一堆花括号，里面有 `"Browser": "Chrome/1xx..."` → 通了，进下一步。
- 打不开、提示拒绝连接 → 说明 Chrome 不是用那个 bat 开的。全部关掉，重新双击 `start-chrome.bat`。

## 三、体检：先看自己还差多少（可选，但建议做）

回到课程那一节，按 `F12` 打开开发者工具，点上方的 **Console**（中文版叫「控制台」），把下面整段粘进去，回车。

它不需要你抄任何 ID——课程号、账号信息它会自己从页面已经发过的请求里读出来。

<p>在 Console 里粘下面这一段（一次粘完，回车）：</p>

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

输出大概长这样（数字是你自己的）：

```
Words in use          4123 秒  差 0 分
Learning              1893 秒  差 0 分
Banked cloze           180 秒  差 17 分
Expressions in use      62 秒  差 19 分
—— 必修 82 片，未达标 31 片，合计缺口 525 分钟
```

「差 0 分」的已经达标，不用管。最后那行合计，就是你要挂多久的量。

> 提示「读不到账号信息」：回到左边目录点一下任意单元，让它重新拉一次数据，再粘一遍。

## 四、让它自己跑（这才是重点）

### 4.1 保存脚本

在 `D:\u5` 里新建 `unipus-auto.ps1`：

记事本 → 另存为 → 文件名一栏写 `"unipus-auto.ps1"`（**带引号**，不然会存成 .txt）→ 保存类型选「所有文件」→ 编码选 **UTF-8**（不选 UTF-8，中文会乱码）。

内容就是下面这一整段：

```powershell
param(
  [int]$Hold   = 1290,   # 每片停留秒数（1220 + 70 秒余量）
  [int]$Target = 1220,   # 达标线
  [int]$Port   = 9222,
  [switch]$Once          # 只跑一片就退出（先试水用）
)
$ErrorActionPreference = 'Stop'
function Log($m) { Write-Host ('[{0}] {1}' -f (Get-Date -Format 'HH:mm:ss'), $m) }

# 1. 找到课程标签页
function Get-Target {
  try { $l = Invoke-RestMethod "http://127.0.0.1:$Port/json/list" -TimeoutSec 5 } catch { return $null }
  @($l) | Where-Object { $_.type -eq 'page' -and $_.url -match 'ucontent\.unipus\.cn' } | Select-Object -First 1
}

# 2. 最小可用的 CDP 客户端（只用 WebSocket，不用装任何模块）
$script:ws = $null; $script:mid = 0
function Connect-Target($t) {
  $script:ws = New-Object System.Net.WebSockets.ClientWebSocket
  $script:ws.ConnectAsync([Uri]$t.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait(8000) | Out-Null
  Log ('已连上标签页 ' + $t.title)
}
function Send-Cdp($method, $params) {
  $script:mid++; $id = $script:mid
  $msg = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  $script:ws.SendAsync((New-Object ArraySegment[byte] -ArgumentList @(,$bytes)), 'Text', $true, [Threading.CancellationToken]::None).Wait(8000) | Out-Null
  $buf = New-Object byte[] 131072
  $sb = New-Object Text.StringBuilder
  while ($true) {
    $task = $script:ws.ReceiveAsync((New-Object ArraySegment[byte] -ArgumentList @(,$buf)), [Threading.CancellationToken]::None)
    if (-not $task.Wait(20000)) { break }
    $r = $task.Result
    if (-not $r.Count) { break }
    [void]$sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $r.Count))
    if ($r.EndOfMessage) { break }
  }
  foreach ($line in ($sb.ToString() -split "`n")) {
    if (-not $line.Trim()) { continue }
    try { $o = $line | ConvertFrom-Json } catch { continue }
    if ($o.id -eq $id) { return $o }
  }
  return $null
}
function Eval($expr) {
  $r = Send-Cdp 'Runtime.evaluate' @{ expression = $expr; awaitPromise = $true; returnByValue = $true }
  if ($r -and $r.result -and $r.result.result) { return $r.result.result.value }
  return $null
}

# 3. 在页面里取「这本书的必修小节 + 各自已有时长」
$planJs = @'
(async function () {
  var m = location.search.match(/courseResourceId=(\d+)/);
  if (!m) return JSON.stringify({ err: 'no-course' });
  var cid = m[1], appu = null, sso = null;
  performance.getEntriesByType('resource').forEach(function (e) {
    var a = e.name.match(/appUserId=(\d+)/); if (a && !appu) appu = a[1];
    var s = e.name.match(/ssoId=([0-9a-f]{32})/); if (s && !sso) sso = s[1];
  });
  if (!appu) return JSON.stringify({ err: 'no-appu' });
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
        out.push({ id: n.nodeId, path: n.path, name: (n.name || '').trim(), sec: n.duration });
      }
      ch.forEach(walk);
    })(d.value);
  }
  var base2 = location.href.split('#')[0].replace(/[&?]_r=\d+/, '');
  var pkg = (location.hash.match(/course-v2:([^\/]+)/) || [])[1] || '';
  var cur = (location.hash.match(/([0-9a-f]{15})$/) || [])[1] || '';
  var tot = (t.value && t.value.totalDetail) ? t.value.totalDetail.duration : 0;
  return JSON.stringify({ cid: cid, pkg: pkg, cur: cur, tot: tot, base: base2, leaves: out });
})()
'@

function Get-Plan {
  $raw = Eval $planJs
  if (-not $raw) { return $null }
  $p = $raw | ConvertFrom-Json
  if ($p.err) { return $p }
  $need = @($p.leaves | Where-Object { $_.sec -lt $Target })
  $gapMin = [math]::Floor((($need | ForEach-Object { $Target - $_.sec } | Measure-Object -Sum).Sum) / 60)
  $p | Add-Member -NotePropertyName need -NotePropertyValue $need -Force
  $p | Add-Member -NotePropertyName gapMin -NotePropertyValue ([int]$gapMin) -Force
  return $p
}

# 4. 主流程：跳到缺的一节 → 停够 → 下一节
$t = Get-Target
if (-not $t) { Log '没找到 U校园课程页。确认 Chrome 是用 start-chrome.bat 开的，并且已经打开了课程里的任意一小节。'; exit 1 }
Connect-Target $t

$round = 0
while ($true) {
  $round++
  $p = Get-Plan
  if (-not $p) { Log '页面没返回数据，可能掉登录了。到 Chrome 里重新登录，再运行一次。'; break }
  if ($p.err -eq 'no-appu') { Log '读不到账号信息：在 Chrome 里点一下左边任意小节，再运行一次。'; break }
  if ($p.err -eq 'no-course') { Log '当前标签不是课程页（地址里没有 courseResourceId）。'; break }
  if (-not $p.need.Count) { Log ('全部达标：总时长 {0} 分钟，没缺口了。' -f [math]::Round($p.tot / 60)); break }

  $curSec = 0
  $curLeaf = $p.leaves | Where-Object { $_.id -eq $p.cur } | Select-Object -First 1
  if ($curLeaf) { $curSec = $curLeaf.sec }
  Log ('第 {0} 轮 | 这本 {1} 片必修 | 当前片已 {2} 秒 | 还差 {3} 分钟' -f $round, $p.leaves.Count, $curSec, $p.gapMin)

  # 当前这一节还没吃满，就继续吃
  if ($curLeaf -and $curSec -lt $Target -and $curSec -gt 0) {
    $left = [math]::Min($Hold, $Target - $curSec + 70)
    Log ('留在当前小节，再停 {0} 分钟' -f [math]::Round($left / 60, 1))
    Start-Sleep -Seconds $left
    $p2 = Get-Plan
    if ($p2 -and -not $p2.err) {
      $n2 = ($p2.leaves | Where-Object { $_.id -eq $p.cur } | Select-Object -First 1)
      if ($n2 -and ($n2.sec - $curSec) -lt ($left * 0.35)) {
        Log ('警告：停了 {0} 秒只涨 {1} 秒。看看窗口是不是被挡住了、是不是掉登录了。' -f $left, ($n2.sec - $curSec))
      }
    }
    if ($Once) { break }
    continue
  }

  $next = $p.need | Select-Object -First 1
  $nav = $p.base + '&_r=' + [DateTimeOffset]::Now.ToUnixTimeMilliseconds() +
         '#/course-v2:' + $p.pkg + '/courseware/' + $next.path
  Log ('跳到：{0}（现在 {1} 秒）' -f $next.name, $next.sec)
  Send-Cdp 'Page.navigate' @{ url = $nav } | Out-Null

  if ($Once) { Log '试水模式：已经跳过去了，盯着学习记录看一分钟就知道通不通。'; break }
  Start-Sleep -Seconds 40
  Start-Sleep -Seconds ($Hold - 40)
}
Log '结束。'
```

### 4.2 先试水，再整夜跑

在 `D:\u5` 里，按住 `Shift` 右键空白处 → 「在此处打开 PowerShell 窗口」（Win11 是「在终端中打开」），然后敲：

```powershell
powershell -ExecutionPolicy Bypass -File .\unipus-auto.ps1 -Once
```

看到这样的输出就是在跑：

```
[10:20:40] 已连上标签页 新视野大学英语（第四版）读写教程1
[10:20:41] 第 1 轮 | 这本 82 片必修 | 当前片已 1191 秒 | 还差 525 分钟
[10:20:41] 跳到：Practicing（现在 1191 秒）
```

`-Once` 只跳一片就停。这时候切回 Chrome，看那一节是不是已经打开了；等一两分钟，再跑一次第三部分的体检，数字动了就说明通了。

确认通了，去掉 `-Once` 整夜跑：

```powershell
powershell -ExecutionPolicy Bypass -File .\unipus-auto.ps1
```

它会一直循环：跳一节 → 停 21 分半 → 回读时长确认涨了 → 换下一节。**这个 PowerShell 窗口别关**（最小化没关系，影响的是浏览器窗口，不是它）。

> 双击 `unipus-auto.ps1` 如果一闪而过，就是执行策略拦了。别管它，用上面那行 `powershell -ExecutionPolicy Bypass -File` 的办法跑，红字会留在窗口里，能看清报什么错。

### 4.3 换书

一本跑完会打印「全部达标」。这时候到 Chrome 里切到另一本书的任意一小节（左边目录点一下，让它整页换过去），再把脚本跑一遍。

**不要同时挂两本书。** 平台会把标签钉在当前这本书上，跨书跳转会被弹回来；而且两个标签只会互相摊薄。

## 五、挂机时要配合的三件事

1. **别锁屏、别让显示器睡着。** 锁屏等于页面不可见，一秒不进账。
2. **浏览器窗口别最小化、别关。** 被别的窗口完全盖住也可能停（Windows 的遮挡检测），拉到最前面，或者放到第二个显示器上。
3. **只开一个标签挂。** 上面说过，多标签是摊薄不是叠加。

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

## 六、出问题了照着这张表查

左边现象，中间原因，右边怎么办。

<div class="err">
<div class="row"><span class="e">双击 ps1 一闪就没</span><span class="c">PowerShell 执行策略拦截</span><span class="f">改用 powershell -ExecutionPolicy Bypass -File 跑</span></div>
<div class="row"><span class="e">没找到 U校园课程页</span><span class="c">调试口没开，或当前标签不是课程页</span><span class="f">用 start-chrome.bat 重开；先打开任意一小节</span></div>
<div class="row"><span class="e">读不到账号信息</span><span class="c">页面还没发过学习记录的请求</span><span class="f">在左边目录点一下任意单元，再运行脚本</span></div>
<div class="row"><span class="e">时长完全不涨</span><span class="c">掉登录（地址跳到 sso.unipus.cn），或页面在后台</span><span class="f">重新登录，把窗口拉前台，再运行脚本</span></div>
<div class="row"><span class="e">涨得比墙钟慢很多</span><span class="c">窗口被挡/最小化，或被系统判为遮挡</span><span class="f">拉到最前，关掉挡它的窗口</span></div>
<div class="row"><span class="e">点目录换了小节，时长记在上一节</span><span class="c">只改了 hash，页面没重新加载</span><span class="f">必须整页跳（脚本就是这么干的）</span></div>
<div class="row"><span class="e">某一片死活不涨，脚本一直跳过</span><span class="c">这节不是必修，或平台这一节不计时</span><span class="f">别死磕，让它跳过，去赚能赚的</span></div>
<div class="row"><span class="e">音频放完了时长没动</span><span class="c">计时按停留算，不认播放进度</span><span class="f">别动倍速，放着就行</span></div>
</div>

## 七、时间账（别抱幻想）

一本读写教程大约 82 片必修小节，每片 20 分 20 秒，净前台停留约 27 小时；三本加起来接近 56 小时。一晚 10 小时，按 0.8–1.1 倍的入账率，大概推 25–30 片，一本的十分之一多一点。

所以这东西的价值是「不用人守着」，不是「一小时刷完」。想快只有两条路：早点开始，或者接受有些小节拿不满。

## 参数

| 项目 | 值 | 说明 |
| --- | --- | --- |
| TARGET | 1220 秒 | 每片达标线，20 分 20 秒 |
| Hold | 1290 秒 | 每片实际停留，多 70 秒抵结算延迟 |
| 换页方式 | 整页跳转 + `&_r=` | 只改 hash 不换账本 |
| 交互 | 不需要 | 平台按停留算，不靠鼠标事件 |
| 会话有效期 | 约 2 小时 | 过期跳 sso，表现为「播着但数字不动」 |
| 入账速率 | 0.8–1.1 倍 | 前台单页实测，个别页会更快 |
| 并行叠加 | 不成立 | 十个标签合计约 1.1 倍 |

<p class="sp-end">就这些。三步：bat 开专用 Chrome 并登录 → 存好 ps1 → 跑起来不管它。卡住了先翻第六节那张表，八条里基本能对上。</p>

<p class="sp-cap">参考</p>
<ol class="sp-ref">
<li><span>01</span><a href="https://uai.unipus.cn" target="_blank" rel="noopener">U校园智慧教学云平台</a></li>
<li><span>02</span><a href="https://chromedevtools.github.io/devtools-protocol/" target="_blank" rel="noopener">Chrome DevTools Protocol（脚本靠它整页跳转）</a></li>
<li><span>03</span><a href="https://developer.mozilla.org/zh-CN/docs/Web/API/Page_Visibility_API" target="_blank" rel="noopener">MDN · Page Visibility API（后台标签为何不计时）</a></li>
<li><span>04</span><a href="https://learn.microsoft.com/zh-cn/windows/win32/api/winbase/nf-winbase-setthreadexecutionstate" target="_blank" rel="noopener">Microsoft Learn · SetThreadExecutionState（防休眠）</a></li>
</ol>
