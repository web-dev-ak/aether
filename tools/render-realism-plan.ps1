#Requires -Version 7.0
# The Markdown backlog is the only source of task status and plan text.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Get-Content -LiteralPath (Join-Path $root 'REALISM_PLAN.md') -Encoding utf8 -Raw
$cover = [regex]::Match($source, '(?m)^\*\*Endless Rides · Working plan for Codex · ([^·\r\n]+) · (Baseline [^*\r\n]+)\*\*\r?$')
if (!$cover.Success) { throw 'Missing plan date or baseline in the Markdown preamble' }
$coverLabel = [Net.WebUtility]::HtmlEncode($cover.Groups[1].Value.Trim()) +
    ' &nbsp; · &nbsp; ' + [Net.WebUtility]::HtmlEncode($cover.Groups[2].Value.Trim())
$tasks = @()
$phases = @()
foreach ($line in ($source -split '\r?\n')) {
    if ($line -match '^## (M\d+) (.+)$') {
        $phase = $Matches[1]
        $slug = ($phase + '-' + $Matches[2]).ToLowerInvariant() -replace '[^a-z0-9 -]', '' -replace ' ', '-'
        $phases += [PSCustomObject]@{id=$phase;title=$Matches[2];slug=$slug}
    }
    if ($line -match '^- \[([ xX])\] \*\*(M\d+\.\d+) (.+?)\.\*\*(.*)') {
        $tick,$id,$title,$rest = $Matches[1],$Matches[2],$Matches[3],$Matches[4]
        if (!$id.StartsWith($phase+'.') -or $id -in $tasks.id) { throw "Invalid checklist ID $id" }
        $state = if ($tick -eq 'x') { 'Done' } elseif ($rest.Contains('**Blocked**')) {
            'Blocked'
        } elseif ($rest.Contains('**In progress**')) { 'In progress' } else { 'Planned' }
        $evidence = if ($rest -match '\[Evidence\]\(([^)]+)\)') { $Matches[1] } else { '' }
        if ($state -eq 'Done' -and !$evidence) { throw "Missing evidence for $id" }
        if ($evidence -and !(Test-Path -LiteralPath (Join-Path $root ($evidence -split '#')[0]))) {
            throw "Evidence missing for $id"
        }
        $tasks += [PSCustomObject]@{id=$id;phase=$phase;title=$title;state=$state;evidence=$evidence}
    }
}
$scenes = [regex]::Matches($source,'(?m)^\| R[1-8] \|.*\| (Open|In review|Passed|Blocked) \|')
if ($scenes.Count -ne 8 -or $phases.Count -ne 11 -or !$tasks.Count) { throw 'Incomplete tracker' }
$passed = @($scenes | Where-Object { $_.Groups[1].Value -eq 'Passed' }).Count
$done = @($tasks | Where-Object state -eq 'Done').Count
$active = @($tasks | Where-Object state -eq 'In progress').Count
$priority = [regex]::Match($source,'(?m)^\*\*Current priority · (M\d+\.\d+)').Groups[1].Value
$next = $tasks | Where-Object { $_.id -eq $priority -and $_.state -eq 'In progress' } | Select-Object -First 1
if (!$next) { $next = $tasks | Where-Object state -eq 'In progress' | Select-Object -First 1 }
if (!$next) { $next = $tasks | Where-Object state -eq 'Planned' | Select-Object -First 1 }
$progress = @(
    '# AETHER — Phase tracker'
    ''
    "**$done of $($tasks.Count) tasks complete** · $active in progress · $($tasks.Count-$done) remaining · $passed of 8 visual studies passed"
    ''
    'Counts measure checklist items. They do not estimate elapsed time or visual quality.'
    ''
    "[Interactive tracker](REALISM_PLAN.html#phase-tracker) · [Source checklist](REALISM_PLAN.md) · [Scene results](REALISM_PLAN.md#visual-review)"
    ''
    "Active — **$($next.id) $($next.title)** · [Priorities by visible impact](REALISM_PLAN.md#priorities-by-visible-impact)"
    ''
    ($source -split '\r?\n' | Where-Object { $_.StartsWith('**Current priority') } | Select-Object -First 1)
    ''
    foreach ($line in ($source -split '\r?\n')) {
        if ($line.StartsWith('**Impact study.') -or $line.StartsWith('**Ramp study.')) {
            $line
            ''
        }
    }
    '| Phase | Done | In progress | Left |'
    '| --- | --- | --- | --- |'
)
foreach ($item in $phases) {
    $rows = @($tasks | Where-Object phase -eq $item.id)
    $n = @($rows | Where-Object state -eq 'Done').Count
    $open = @($rows | Where-Object state -eq 'In progress').Count
    $progress += "| [$($item.id) · $($item.title)](#$($item.slug)) | $n / $($rows.Count) | $open | $($rows.Count-$n) |"
}
foreach ($item in $phases) {
    $progress += @('',"## $($item.id) $($item.title)",'')
    foreach ($task in ($tasks | Where-Object phase -eq $item.id)) {
        $tick = if ($task.state -eq 'Done') { 'x' } else { ' ' }
        $link = if ($task.evidence) { " · [Evidence]($($task.evidence))" } else { '' }
        $progress += "- [$tick] [$($task.id) $($task.title)](REALISM_PLAN.md#$($item.slug)) · $($task.state)$link"
    }
}
$progress += @('', 'Edit the source checklist in REALISM_PLAN.md and run `npm run tracker` to regenerate both reading copies.')
Set-Content -LiteralPath (Join-Path $root 'PROGRESS.md') -Value $progress -Encoding utf8
$trackerData = ConvertTo-Json -InputObject @{phases=$phases;tasks=$tasks;passed=$passed;next=$next.id} -Depth 5 -Compress -EscapeHandling EscapeHtml
$references = Get-Content -Raw -Encoding utf8 -LiteralPath (Join-Path $root 'docs/realism/references.json') | ConvertFrom-Json
if ($references.Count -ne 8) { throw 'Expected eight visual studies' }
foreach ($ref in $references) {
    foreach ($asset in @($ref.preview,$ref.baseline)) {
        if (!(Test-Path -LiteralPath (Join-Path $root $asset))) { throw "Missing study asset $asset" }
    }
}
$data = ConvertTo-Json -InputObject $references -Depth 5 -Compress -EscapeHandling EscapeHtml
$html = (ConvertFrom-Markdown -LiteralPath (Join-Path $root 'REALISM_PLAN.md')).Html
foreach ($item in $phases) {
    if (!$html.Contains(('id="{0}"' -f $item.slug))) { throw "Missing phase anchor $($item.slug)" }
}
$headings = [regex]::Matches($html, '<h2 id="([^"]+)">([^<]+)</h2>')
if ($headings.Count -eq 0) { throw 'Missing section headings' }
$links = [System.Text.StringBuilder]::new()
$sections = [System.Text.StringBuilder]::new()
$intro = $html.Substring(0, $headings[0].Index) -replace '(?s)^.*?</h1>\s*<p>.*?</p>', ''
for ($i = 0; $i -lt $headings.Count; $i++) {
    $heading = $headings[$i]
    $id = $heading.Groups[1].Value
    $name = $heading.Groups[2].Value
    $end = if ($i+1 -lt $headings.Count) { $headings[$i+1].Index } else { $html.Length }
    $start = $heading.Index + $heading.Length
    $body = $html.Substring($start, $end - $start).Trim()
    $body = $body.Replace('<table>', '<div class="table" role="region" tabindex="0" aria-label="Scrollable table"><table>').Replace('</table>', '</table></div>')
    $body = $body.Replace('<p><strong>Exit</strong>', '<p class="exit"><strong>Exit</strong>')
    $label = '{0:D2}' -f ($i+1)
    if ($name -match '^([MR]\d+) (.*)$') {
        $label = $Matches[1]
        $name = $Matches[2]
    }
    if ($i -eq 0) { [void]$links.AppendLine('<b>Direction</b>') }
    if ($id -eq 'eight-visual-benchmarks') { [void]$links.AppendLine('<b>Visual studies</b>') }
    if ($id -eq 'acceptance-tests') { [void]$links.AppendLine('<b>Planning</b>') }
    if ($label -eq 'M0') { [void]$links.AppendLine('<b>Production</b>') }
    if ($id -eq 'asset-production-rules') { [void]$links.AppendLine('<b>Field notes</b>') }
    [void]$links.AppendLine(('<a href="#{0}"><span>{1}</span>{2}</a>' -f $id,$label,$name))
    [void]$sections.AppendLine(('<section id="{0}"><h2><span>{1}</span>{2}</h2>{3}</section>' -f $id,$label,$name,$body))
}

$template = @'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>AETHER — Realism production plan</title>
<style>
:root{--ink:#192e2e;--dim:#4d6360;--accent:#126a54;--line:#d8dfd8;--paper:#fafaf6;--lime:#ceef94;--side:294px;--mono:Consolas,ui-monospace,monospace}
*{box-sizing:border-box}
html{scroll-padding-top:24px}
body{margin:0;background:var(--paper);font:16px/1.65 "Segoe UI",system-ui,sans-serif;color:var(--ink);overflow-wrap:anywhere}
a{color:var(--accent);text-underline-offset:3px;text-decoration-thickness:1px}
a:hover{color:#994927}
button,input{font:inherit;color:inherit}
:focus-visible{outline:3px solid #e48844;outline-offset:3px}
aside{position:fixed;inset:0 auto 0 0;width:var(--side);background:#112926;color:#eff5eb;display:flex;flex-direction:column;z-index:2}
.brand{display:flex;align-items:center;gap:12px;padding:23px 24px 20px;font-weight:760;letter-spacing:.24em;color:white;text-decoration:none;font-size:19px}
.brand:hover,aside a:hover{color:var(--lime)}
.brand svg{width:40px;color:var(--lime)}
#menu{display:none}
.search{padding:0 20px 16px;border-bottom:1px solid #fff2}
input[type=search]{border:1px solid #ffffff45;width:100%;background:#ffffff07;padding:9px 11px;border-radius:5px;font-size:14px}
input::placeholder{color:#bdccc6}
nav{padding:0 13px 28px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#637971 transparent;flex:1}
nav b,.kicker,.folio,h2 span{font:600 12px/1.3 var(--mono);letter-spacing:.12em;text-transform:uppercase}
nav b{display:block;color:#a6bbb2;margin:24px 10px 9px}
nav a{display:grid;grid-template-columns:34px 1fr;font-size:14px;line-height:1.32;text-decoration:none;color:#e1eae5;padding:8px 10px;border-radius:4px}
nav a span{font:13px/1.5 var(--mono);color:#a9bfb6}
nav a.active{background:#ffffff10;color:white;box-shadow:inset 2px 0 var(--lime)}
nav a.active span{color:var(--lime)}
[hidden]{display:none!important}
#empty{padding:8px 10px;font-size:14px}
.actions{display:flex;align-items:center;gap:18px;padding:16px 22px;border-top:1px solid #fff2;font-size:13px}
.actions a,button{color:var(--lime);text-decoration:none;background:none;padding:0;cursor:pointer;border:0}
.actions a:hover,button:hover{text-decoration:underline}
main{margin-left:var(--side)}
header{position:relative;isolation:isolate;overflow:hidden;min-height:clamp(350px,32vw,530px);display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:7%;color:#fff;background:#203e3c}
header:before{content:"";position:absolute;inset:-11% 0 -18%;background:url("previews/range-lake.jpg") 35% center / cover;z-index:-2}
header:after{content:"";position:absolute;inset:0;background:linear-gradient(95deg,#072220ed 0%,#0a232580 35%,transparent 70%),linear-gradient(0deg,#10232594,transparent 40%);z-index:-1}
.kicker{color:var(--lime);letter-spacing:.17em}
h1{font-size:clamp(54px,6.1vw,110px);line-height:.98;letter-spacing:-.052em;font-weight:660;margin:17px 0 23px}
header small{font-size:14px;letter-spacing:.035em}
.folio{position:absolute;right:4%;top:6%;font-size:11px;background:#112926c9;padding:6px 9px;border-radius:3px}
article{max-width:1100px;padding:0 clamp(25px,5vw,85px) 80px;margin:auto}
.intro{padding:clamp(25px,4vw,65px) 0 24px}
.intro p:first-child{font:clamp(23px,2.1vw,33px)/1.42 Georgia,serif;letter-spacing:-.014em;margin:0 0 25px}
.intro p:last-child{font-size:14px;line-height:2}
section{border-top:1px solid #bacbc2;padding:42px 0 34px}
h2,h3{font-weight:660;letter-spacing:-.03em;line-height:1.15}
h2{font-size:clamp(29px,2.85vw,43px);margin:0 0 25px}
h2 span{display:block;font-size:14px;margin-bottom:12px;color:var(--accent)}
h3{font-size:23px;margin:34px 0 15px}
p{margin:0 0 19px}
p strong,li strong{font-weight:660}
img{display:block;width:100%;height:auto;border-radius:4px}
p:has(>img)+p{font-size:14px;color:var(--dim);margin-top:-9px}
code{font: .88em/1.4 var(--mono);background:#e9eee7;padding:1px 4px;border-radius:3px}
.table{overflow:auto;border:1px solid var(--line);border-radius:6px;margin:20px 0 27px}
table{border-spacing:0;width:100%;font-size:15px;line-height:1.52;background:#fff}
th,td{padding:14px 16px;vertical-align:top;text-align:left;border-bottom:1px solid var(--line)}
th{color:#f6fff7;background:#224640;font-size:14px;font-weight:600}
tr:last-child td{border:none}
td:first-child{font-weight:570;min-width:94px}
tr:nth-child(even){background:#f1f5ef}
ol{padding-left:24px}
ol li{padding:6px}
li::marker{color:var(--accent);font-weight:700}
ul.contains-task-list{list-style:none;padding:0;margin:20px 0 26px}
.task-list-item{position:relative;border-top:1px solid var(--line);padding:17px 0 17px 32px}
.task-list-item strong{color:var(--accent)}
.task-list-item input{position:absolute;left:0;top:22px;margin:0;width:16px;height:16px;accent-color:var(--accent)}
.exit{background:#e7f0df;padding:20px 24px;border-left:3px solid #679957}
.exit strong{color:#315d23}
@media(max-width:940px){
:root{--side:265px}
body{font-size:15px}
article{padding-inline:25px}
th,td{padding:11px}
}
@media(max-width:800px){
html{scroll-padding-top:78px}
aside{width:100%;bottom:auto;max-height:92dvh;box-shadow:0 2px 8px #0002}
aside:not(.open) :is(nav,.search,.actions){display:none}
.brand{padding:15px 20px;font-size:17px}
#menu{display:block;position:absolute;right:19px;top:17px;font-size:15px}
main{margin:59px 0 0}
header{min-height:315px}
.folio{font-size:10px;top:auto;bottom:5%}
section{padding:30px 0 20px}
}
@media(max-width:600px){
article{padding-inline:20px}
.table{border:none}
table,tbody,tr,td{display:block}
thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
tr{padding:6px 15px 16px;border:1px solid var(--line);border-radius:5px;margin-bottom:12px}
td{padding:10px 0 0;border:none}
td:before{content:attr(data-title);display:block;color:var(--accent);font-size:12px;font-weight:650}
}
@media print{
@page{margin:15mm}
*{print-color-adjust:exact}
aside,.intro p:last-child{display:none}
main{margin:0}
body,table{font-size:10pt;line-height:1.38;background:white}
article{max-width:none;padding:0}
header{min-height:75mm}
h1{font-size:44pt}
h2{font-size:22pt}
h3{font-size:14pt}
h2,h3{break-after:avoid}
section{padding:20px 0 8px}
.table{overflow:visible}
table{display:table}
thead{display:table-header-group;position:static;clip-path:none}
tbody{display:table-row-group}
tr{display:table-row}
td,th{display:table-cell;padding:6px}
td:before{display:none}
tr,li,img,.exit{break-inside:avoid}
.task-list-item{padding:9px 0 9px 24px}
.task-list-item input{top:11px}
img{width:80%;margin:auto}
}
.study-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:22px 0 28px}
.study-grid a{color:var(--ink);text-decoration:none;font-size:14px;font-weight:620;line-height:1.4}
.study-grid a:hover{text-decoration:underline}
.study-grid img{margin-bottom:7px;aspect-ratio:16/9}
.study-grid span{font:600 12px var(--mono);color:var(--accent);margin-right:5px}
.intro .explore{background:var(--ink);border-radius:5px;color:#fff;padding:10px 15px;display:inline-block;text-decoration:none;margin-bottom:9px;font-weight:600;font-size:15px}
.explore:hover{background:var(--accent)}
.viewer{margin:0 0 18px}
.viewer+p{font-size:14px;color:var(--dim)}
.views{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin:0 0 12px}
.viewer button{background:#e7ede7;color:#214039;padding:9px 14px;border:1px solid transparent;border-radius:4px;font:600 14px/1.4 "Segoe UI",system-ui,sans-serif}
.viewer button:hover{text-decoration:none;border-color:#638c76}
.viewer button[aria-pressed=true]{color:white;background:#1a4a3e}
.views a{margin-left:auto;font-size:14px}
.frames{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;gap:8px}
.viewer figure{margin:0}
.photo{aspect-ratio:16/9;position:relative;overflow:hidden;background:#112926;border-radius:5px}
.photo img{width:100%;height:100%;transform-origin:0 0;display:block}
.focus{position:absolute;transform:translate(-50%,-50%);width:3.57143%;aspect-ratio:1;border:2px solid white;box-shadow:0 0 0 1px black,0 0 0 1px black inset}
.viewer figcaption,.inspect{color:var(--dim);font-size:13px;line-height:1.45;margin-top:7px}
.inspect{margin:12px 0 7px}
.patches{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
.patches button{display:flex;justify-content:space-between;align-items:center;text-align:left;gap:5px;padding:9px 10px;font-size:13px}
.patches strong{font:600 14px var(--mono);margin-left:auto}
.swatch{width:14px;height:14px;flex:none;border-radius:3px;box-shadow:inset 0 0 0 1px #203e3c42,0 0 0 1px #ffffff45}
@media(max-width:1070px){
.study-grid,.patches{grid-template-columns:repeat(2,1fr)}
.frames{grid-auto-flow:row}
}
@media(max-width:600px){
.views{gap:3px}
.viewer button{padding:9px 8px;font-size:12px}
.views a{font-size:12px;margin:3px 0 0 auto}
.study-grid{gap:13px 9px}
}
@media print{
.views,.inspect,.patches,.focus,.study-grid,.explore,.frames figure:last-child{display:none!important}
.frames figure:first-child{display:block!important}
.photo img{transform:none!important}
.viewer{break-inside:avoid}
.viewer figcaption{display:none}
}
.intro .explore{margin-right:10px}
.totals{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;margin-bottom:24px;color:white;overflow:hidden;border-radius:6px;background:#3a514a}
.totals div{padding:18px;background:#15372f}
.totals strong{display:block;color:var(--lime);font:600 26px/1.2 var(--mono)}
.totals span{font-size:14px}
.tracking{display:flex;gap:6px;flex-wrap:wrap;margin:23px 0 14px}
.tracking button{padding:7px 12px;font-weight:600;font-size:14px;border-radius:4px;background:#e4ece5;color:var(--ink)}
.tracking button[aria-pressed=true]{background:var(--accent);color:white}
.tracking button:disabled{opacity:.52;cursor:default;text-decoration:none}
.phases details{border-top:1px solid var(--line)}
.phases summary{cursor:pointer;display:grid;grid-template-columns:16px 1fr 18% 64px;align-items:center;gap:10px;padding:14px 10px}
.phases summary:before{content:'+';color:var(--accent);font-size:19px}
.phases details[open] summary:before{content:'−'}
.phases summary:hover,.phases details[open] summary{background:#ecf1eb}
.phases summary strong{font-weight:600}
.phases progress{accent-color:var(--accent);width:100%;height:11px}
.phases small{font:14px var(--mono);text-align:right}
.task-row{display:flex;align-items:baseline;gap:12px;padding:12px 10px 12px 32px;font-size:15px;border-bottom:1px solid var(--line)}
.task-row a:first-child{flex:1}
.task-row span,.proof{font-size:13px}
.task-row span{color:var(--dim)}
.task-row .Done{color:#0f6234;font-weight:650}
.task-row .In{color:#914215;font-weight:650}
.task-row .Blocked{color:#b13a28}
.task-list-item:target{background:#e9f4dc}
@media(max-width:650px){
.totals{grid-template-columns:repeat(2,1fr)}
.totals div{padding:13px}
.phases summary{grid-template-columns:10px 1fr 45px;line-height:1.35}
.phases progress{display:none}
.task-row{flex-wrap:wrap;gap:6px;font-size:14px;padding-left:18px}
.task-row a:first-child{flex-basis:100%}
.task-row span{margin-left:auto}
}
@media print{.tracking{display:none}}
</style>
</head>
<body id="top">
<aside>
<a class="brand" href="#top"><svg viewBox="0 0 48 32" fill="none" aria-hidden="true"><path d="M2 28 19 4l7.5 11L34 5l12 23H2Zm9 0 8-12 8 12m-4 0L34 13l7 15" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></svg>AETHER</a>
<button id="menu" aria-controls="chapters" aria-expanded="false">Chapters</button>
<div class="search"><input type="search" aria-label="Find chapters by word" placeholder="Find chapters by word"></div>
<nav id="chapters" aria-label="Plan sections">
@@NAV@@
<p id="empty" hidden>No matching chapters</p>
</nav>
<div class="actions"><a href="REALISM_PLAN.md">Markdown source ↗</a><button id="print">Print plan</button></div>
</aside>
<main>
<header>
<div class="kicker">Endless Rides &nbsp; / &nbsp; Production</div>
<h1>Realism<br>plan</h1>
<small>@@COVER@@</small>
<div class="folio">Alpine Pass &nbsp; / &nbsp; In game</div>
</header>
<article>
<div class="intro">@@INTRO@@</div>
@@SECTIONS@@
</article>
</main>
<script>
const one = q => document.querySelector(q)
const side = one('aside'), menu = one('#menu'), search = one('.search input'), nav = one('nav')
const links = Array.from(nav.querySelectorAll('a'))
const sections = links.map(link => one(link.hash))
const studies = @@REFERENCES@@
const make = (tag, className, text) => {
  const el = document.createElement(tag)
  if (className) el.className = className
  if (text) el.textContent = text
  return el
}
const overview = one('#eight-visual-benchmarks')
const grid = make('div','study-grid')
overview.querySelector('p').after(grid)
const start = make('a','explore','Explore all eight references  →')
start.href = '#eight-visual-benchmarks'
one('.intro p').after(start)
for (const study of studies) {
  const section = one('section[id^="' + study.id.toLowerCase() + '-"]')
  const ref = section.querySelector('img')
  const link = make('a')
  link.href = '#' + section.id
  const thumb = ref.cloneNode()
  thumb.alt = ''
  link.append(thumb,make('span',null,study.id),section.querySelector('h2').lastChild.textContent)
  grid.append(link)

  const viewer = make('div','viewer')
  ref.parentElement.replaceWith(viewer)
  const views = make('div','views')
  const frames = make('div','frames')
  const inspect = make('div','inspect','Inspect a 32 × 32 sample at 3× zoom. Values run from 0 to 255.')
  const patches = make('div','patches')
  const focus = make('span','focus')
  const frame = (img, label) => {
    const figure = make('figure')
    const box = make('div','photo')
    box.append(img)
    figure.append(box,make('figcaption',null,label))
    frames.append(figure)
    return figure
  }
  const target = frame(ref,'Supplied reference · ' + study.id)
  ref.parentElement.append(focus)
  const baseline = make('img')
  baseline.alt = 'AETHER v2.5 · ' + study.baseline.split('range-')[1].split('.')[0] + ' comparison'
  baseline.src = study.baseline
  const control = frame(baseline,'AETHER v2.5 · Closest available view, different setup')
  const caption = target.querySelector('figcaption')
  caption.setAttribute('aria-live','polite')
  const full = make('a',null,'Full size ↗')
  full.href = study.preview
  full.target = '_blank'
  full.rel = 'noopener'
  const show = (view, point) => {
    target.hidden = view === 1
    control.hidden = view === 0
    inspect.hidden = patches.hidden = view !== 0
    full.href = view === 1 ? study.baseline : study.preview
    full.hidden = view === 2
    focus.hidden = !point
    caption.textContent = 'Supplied reference · ' + study.id
    ref.style.transform = ''
    if (point) {
      const px = point.x / 2688 * 300, py = point.y / 1512 * 300
      const offset = p => Math.min(200,Math.max(0,p - 50))
      const dx = offset(px), dy = offset(py)
      ref.style.transform = 'translate(-' + dx + '%, -' + dy + '%) scale(3)'
      focus.style.left = (px-dx)+'%'
      focus.style.top = (py-dy)+'%'
      caption.textContent += ' · ' + point.label + ' at (' + point.x + ', ' + point.y + ') · Median ' + point.tone + ' · ' + point.color + ' · Select again to reset'
    }
    views.querySelectorAll('button').forEach((button,i) => button.setAttribute('aria-pressed', String(view === i)))
    patches.querySelectorAll('button').forEach((button,i) => button.setAttribute('aria-pressed', String(point === study.points[i])))
  }
  ;['Reference','AETHER v2.5','Compare'].forEach((name,i) => {
    const button = make('button',null,name)
    button.onclick = () => show(i)
    views.append(button)
  })
  views.append(full)
  for (const point of study.points) {
    const button = make('button',null,point.label)
    const swatch = make('span','swatch')
    swatch.style.backgroundColor = point.color
    button.title = point.label + ' · ' + point.color
    button.prepend(swatch)
    button.append(make('strong',null,String(point.tone)))
    button.onclick = () => show(0,button.getAttribute('aria-pressed') === 'true' ? null : point)
    patches.append(button)
  }
  viewer.append(views,frames,inspect,patches)
  show(0)
}
one('#visual-review tbody').querySelectorAll('tr').forEach((row, i) => {
  const anchor = make('a',null,studies[i].id)
  anchor.href = grid.children[i].hash
  row.cells[0].replaceChildren(anchor)
})
const tracker = @@TRACKER@@
const tasks = tracker.tasks
const count = (list, state) => list.filter(t=>t.state===state).length
const done = count(tasks,'Done')
const trackerBody = one('#phase-tracker')
const totals = make('div','totals')
for (const [label, value] of [
  ['Tasks complete',done+' / '+tasks.length],
  ['In progress',count(tasks,'In progress')],
  ['Remaining',tasks.length-done],
  ['Visual approvals',tracker.passed+' / 8'],
]) {
  const cell = make('div')
  cell.append(make('strong',null,String(value)),make('span',null,label))
  totals.append(cell)
}
const trackerFilter = make('div','tracking')
const taskArea = make('div','phases')
trackerBody.querySelector('h2').after(totals)
trackerBody.append(trackerFilter,taskArea)
const nextTask=tasks.find(t=>t.id===tracker.next)
const taskCards = tracker.phases.map(phase=>{
  const list=tasks.filter(t=>t.phase===phase.id)
  const completed=count(list,'Done')
  const phaseCard=make('details')
  phaseCard.open=phase.id===nextTask?.phase
  const summary=make('summary')
  const bar=make('progress')
  bar.max=list.length
  bar.value=completed
  bar.setAttribute('aria-label',phase.id+' tasks completed')
  summary.append(make('strong',null,phase.id+' · '+phase.title),bar,make('small',null,completed+' / '+list.length))
  phaseCard.append(summary)
  const items=one('#'+phase.slug).querySelectorAll('.task-list-item')
  const records=list.map((t,i)=>{
    const row=make('div','task-row')
    const link=make('a',null,t.id+' '+t.title)
    items[i].id='task-'+t.id.replace('.','-')
    link.href='#'+items[i].id
    row.append(link)
    if(t.evidence){
      const evidence=make('a','proof','Evidence ↗')
      evidence.href=t.evidence
      row.append(evidence)
    }
    row.append(make('span',t.state.split(' ')[0],t.state))
    phaseCard.append(row)
    return {row,task:t}
  })
  taskArea.append(phaseCard)
  return {phaseCard,records}
})
for (const name of ['All tasks','Remaining','In progress','Done','Blocked']){
  const button=make('button',null,name)
  button.setAttribute('aria-pressed',String(name==='All tasks'))
  button.disabled=['In progress','Done','Blocked'].includes(name)&&!count(tasks,name)
  button.onclick=()=>{
    for(const other of trackerFilter.children)other.setAttribute('aria-pressed',String(other===button))
    for(const {phaseCard,records} of taskCards){
      for(const {row,task} of records)row.hidden=!(name==='All tasks'||(name==='Remaining'?task.state!=='Done':task.state===name))
      phaseCard.hidden=records.every(({row})=>row.hidden)
      phaseCard.open=!['All tasks','Remaining'].includes(name)||records.some(r=>r.task===nextTask)
    }
  }
  trackerFilter.append(button)
}
const jump=make('a','explore','Track development  →')
jump.href='#phase-tracker'
start.before(jump)
const index = sections.map(section => section.textContent.toLowerCase())
function expand(on) {
  side.classList.toggle('open', on)
  menu.setAttribute('aria-expanded', String(on))
  menu.textContent = on ? 'Close' : 'Chapters'
}
menu.onclick = () => expand(!side.classList.contains('open'))
side.addEventListener('click', e => {if(e.target.closest('a')) expand(false)})
one('#print').onclick = () => window.print()
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') expand(false)
})
search.oninput = () => {
  const query = search.value.trim().toLowerCase()
  links.forEach((link, i) => link.hidden = !index[i].includes(query))
  nav.querySelectorAll('b').forEach(b => b.hidden = Boolean(query))
  one('#empty').hidden = links.some(link => !link.hidden)
  nav.scrollTop = 0
}
let current = -2
function locate() {
  let i = sections.findLastIndex(s => s.getBoundingClientRect().top <= 105)
  if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 2) i = links.length - 1
  if (i === current) return
  current = i
  links.forEach((link,j) => {
    link.classList.toggle('active', j === i)
    if (j === i) link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  })
  const item = links[i]
  if (!item || search.value || !nav.clientHeight) return
  const y = item.getBoundingClientRect().top - nav.getBoundingClientRect().top
  if (y < 0 || y + item.offsetHeight > nav.clientHeight) nav.scrollTop += y - nav.clientHeight / 2
}
document.querySelectorAll('table').forEach(table => {
  const titles = Array.from(table.querySelectorAll('th'), th => th.textContent)
  table.querySelectorAll('td').forEach(td => td.dataset.title = titles[td.cellIndex])
})
one('#work-order').querySelectorAll('tbody tr').forEach(row => {
  const cell = row.cells[0]
  const id = cell.textContent.split(' ')[0].toLowerCase() + '-'
  const section = sections.find(s => s.id.startsWith(id))
  if (!section) return
  const link = document.createElement('a')
  link.href = '#' + section.id
  link.textContent = cell.textContent
  cell.replaceChildren(link)
})
window.addEventListener('scroll',locate,{passive:true})
window.addEventListener('load',locate)
locate()
</script>
</body>
</html>
'@
$page = $template.Replace('@@COVER@@',$coverLabel).Replace('@@NAV@@',$links.ToString()).Replace('@@INTRO@@',$intro).Replace('@@SECTIONS@@',$sections.ToString())
Set-Content -LiteralPath (Join-Path $root 'REALISM_PLAN.html') -Value $page.Replace('@@REFERENCES@@',$data).Replace('@@TRACKER@@',$trackerData) -Encoding utf8
