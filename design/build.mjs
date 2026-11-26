import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { themes } from './src/themes.mjs';
import { art, icon } from './src/art.mjs';
const url = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(url(p), 'utf8');
const write = (p,s) => writeFileSync(url(p),s);
const vars = (t) => t.colors.map((c,i)=>`--${['bg','surface','text','accent','line','soft'][i]}:${c}`).join(';');
const css = read('./src/ui.css');
const script = read('./src/app.js');
const num = (i) => String(i+1).padStart(2,'0');
mkdirSync(url('./concepts'), {recursive:true});
function doc(title, attrs, style, markup, javascript='') {
 return `<!doctype html>
<html lang="zh-CN"${attrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${style}</style>
</head>
<body>
${markup}
${javascript ? `<script>\n${javascript}\n</script>` : ''}
</body>
</html>\n`;
}
const btn = (id, label, ico, attr='') => `<button type="button" id="${id}" class="icon-btn" aria-label="${label}" title="${label}" ${attr}>${icon(ico)}</button>`;
const close = (id) => btn(`close-${id}`,'关闭','close',`data-close="${id}"`);
const simpleClose = (id,label) => `<button type="button" class="btn" data-close="${id}">${label}</button>`;
const nav = (v,i,label) => `<button type="button" class="nav" data-view="${v}">${icon(i)}${label}<small id="${v}-count"></small></button>`;
for (const [i,t] of themes.entries()) {
  const markup = `<div class="shell">
    <aside class="rail" aria-label="工作区导航">
      <a class="brand" href="../index.html" title="返回方案总览"><span class="brand-mark" aria-hidden="true">${t.mark}</span><span><strong>${t.name}</strong><small>${t.en} / NOTES</small></span></a>
      <section class="rail-nav"><span class="rail-label">工作区 / Workspace</span><nav class="nav-stack" aria-label="笔记筛选">${nav('all','stack','全部笔记')}${nav('star','star','星标')}</nav></section>
      <section class="rail-tags"><span class="rail-label">标签 / Tags</span><div id="tags" class="tags-stack" aria-label="按标签筛选"></div></section>
      <div class="rail-foot"><a class="gallery-link" href="../index.html">${icon('arrow')} 方案总览</a><div class="prototype">CONCEPT ${num(i)} / 10</div></div>
    </aside>
    <main class="main">
      <header class="topbar"><div class="crumb">NOTE / 工作区</div><div class="top-actions">
        <label class="search">${icon('search')}<span class="sr-only">搜索笔记</span><input id="search" type="search" placeholder="搜索笔记…"><kbd aria-hidden="true">⌘K</kbd></label>
        <button type="button" id="add" class="btn primary">${icon('plus')}新建笔记</button>
        <button type="button" id="account-button" class="btn account" aria-label="演示账户">${icon('user')}<span id="profile-name"></span></button>
      </div></header>
      <div class="space">
        <section class="hero"><div class="hero-copy"><div class="eyebrow"><i></i>${t.date}</div><h1>${t.tagline}</h1><p>${t.description.split('。')[0]}。</p></div><div class="hero-art">${art(t)}</div><span class="hero-count"><b id="hero-total"></b> NOTES</span></section>
        <div class="stats" ${t.id==='orbit'?'':'hidden'} aria-label="工作区概况"><button type="button" data-view="all"><strong id="metric-all"></strong>条笔记</button><button type="button" data-view="star"><strong id="metric-star"></strong>条星标</button><button type="button" id="metric-tag-button"><strong id="metric-tags"></strong>个标签</button></div>
        <section class="workspace" aria-labelledby="section-title">
          <header class="section-bar"><div><div class="section-kicker">${['Catalog','Explorer','Timeline','Pinboard','Dispatch','Stream','Library','Register','Contents','Collection'][i]} / 笔记本</div><h2 id="section-title">全部笔记</h2></div>
          <div class="view-actions"><span class="count" id="visible-count" aria-live="polite"></span><label><span class="sr-only">排序</span><select id="sort"><option value="recent">最近更新</option><option value="old">较早优先</option><option value="title">按标题</option></select></label></div></header>
          <p id="filter-note" class="filter-note" hidden></p>
          <div class="body-grid"><div><div class="row-labels" id="row-labels" hidden aria-hidden="true"><span>编号 / 日期</span><span>标题</span><span>正文摘录</span><span>标签</span></div><div id="notes" class="note-list"></div>
          <div class="empty" id="empty" hidden><strong id="empty-title"></strong><p id="empty-hint"></p><button type="button" id="empty-reset" class="btn">清除筛选</button><button type="button" id="empty-new" class="btn primary">新建笔记</button></div></div>
          <aside class="pane" id="pane" aria-labelledby="pane-title" hidden><header class="pane-head"><div><div class="note-overline" id="pane-meta"></div><h3 id="pane-title"></h3></div><div class="actions">${btn('pane-edit','编辑笔记','edit')}${btn('pane-delete','删除笔记','trash')}</div></header><div class="markdown" id="pane-body"></div></aside></div>
        </section>
        <footer class="footline"><span>GONGSIKAI NOTE / ${t.en}</span><span>演示数据 · 仅保存在本机浏览器</span></footer>
      </div>
    </main>
  </div>
  <dialog class="modal" id="reader" aria-labelledby="reader-title"><header class="modal-head"><div><div class="note-overline" id="reader-meta"></div><h2 id="reader-title"></h2></div>${close('reader')}</header><div class="modal-body markdown" id="reader-body"></div><footer class="modal-foot"><button type="button" id="reader-delete" class="btn danger">${icon('trash')}删除笔记</button><button type="button" id="reader-edit" class="btn primary">${icon('edit')}编辑笔记</button></footer></dialog>
  <dialog class="modal" id="composer" aria-labelledby="composer-title"><form id="compose-form" novalidate><header class="modal-head"><h2 id="composer-title">新建笔记</h2>${close('composer')}</header><div class="modal-body form-fields"><label class="field">标题<input id="title" name="title" maxlength="72" placeholder="给这条笔记起个名字" required></label><label class="field">标签<input id="note-tags" name="tags" maxlength="100" placeholder="用顿号或逗号隔开，例如：生活、灵感"></label><div class="tabs" role="tablist" aria-label="正文模式"><button type="button" id="tab-edit" role="tab" aria-controls="compose-label" data-mode="edit" class="tab">Markdown 编辑</button><button type="button" id="tab-preview" role="tab" aria-controls="preview" data-mode="preview" class="tab">预览</button></div><div id="compose-label" role="tabpanel" aria-labelledby="tab-edit"><label class="field"><span class="sr-only">笔记正文</span><textarea id="body" name="body" placeholder="写点什么吧…" maxlength="50000" required></textarea></label></div><div id="preview" role="tabpanel" aria-labelledby="tab-preview" class="preview markdown" hidden></div><p class="help">支持标题、列表、引用、强调和代码块。</p></div><footer class="modal-foot"><span></span><div class="actions">${simpleClose('composer','取消')}<button type="submit" class="btn primary">保存笔记</button></div></footer></form></dialog>
  <dialog class="modal small" id="delete" aria-labelledby="delete-heading"><form id="delete-form"><header class="modal-head"><h2 id="delete-heading">删除笔记？</h2>${close('delete')}</header><div class="modal-body">「<span id="delete-title"></span>」将从当前原型删除。</div><footer class="modal-foot"><span></span><div class="actions">${simpleClose('delete','取消')}<button type="submit" class="btn danger">确认删除</button></div></footer></form></dialog>
  <dialog class="modal small" id="account" aria-labelledby="account-title"><form id="profile-form"><header class="modal-head"><h2 id="account-title">演示账户</h2>${close('account')}</header><div class="modal-body form-fields"><p class="help">只修改本地显示名称，不会创建账号，也不需要输入密码。</p><label class="field">显示名称<input id="display-name" maxlength="20" required autocomplete="off" placeholder="例如：小记"></label></div><footer class="modal-foot"><button type="button" id="sign-out" class="btn" hidden>恢复访客</button><button type="submit" class="btn primary">保存名称</button></footer></form></dialog>
  <div id="status" class="status" role="status" aria-live="polite" hidden></div>
  <template id="icon-star">${icon('star')}</template>`;
  write(`./concepts/${num(i)}-${t.id}.html`,doc(`${t.name} · 龚思凯笔记`,` data-theme="${t.id}" data-layout="${t.layout}"${t.dark?' data-dark':''} style="${vars(t)}"`,css,markup,script));
}
const gallery = `<header class="top"><a class="identity" href="index.html"><span>N.</span><div>龚思凯笔记<small>INTERFACE STUDIES</small></div></a><span class="edition">NOTE DESIGN STUDIES / 01–10</span></header>
<main><section class="intro"><div><div class="eyebrow"><span></span> UI CONCEPTS / 交互原型</div><h1>同一本笔记，<br>十种打开方式<span>。</span></h1><p>从纸页编辑部到深色开发工作台。打开任一方案，试着写、搜、改一条笔记，再比较哪种布局更适合你。</p></div><div class="index-mark" aria-hidden="true">10<small>INTERFACE<br>CONCEPTS</small></div></section>
<section aria-labelledby="list-title"><div class="section"><h2 id="list-title">设计索引</h2><span>10 个独立方案 / 可离线打开</span></div><div class="cards">${themes.map((t,i)=>`<a class="card" href="concepts/${num(i)}-${t.id}.html" style="${vars(t)}" aria-label="打开 ${t.name}">
<div class="thumb" data-look="${t.layout}" aria-hidden="true"><div class="mockbar"><b>${t.mark}</b><span></span><i></i><i></i></div><div class="mockgrid"><div class="mockrail"><i></i><i></i><i></i></div><div class="mockmain"><div class="mockhero"><div><small>${t.en.toUpperCase()} / ${num(i)}</small><strong>${t.tagline}</strong></div>${art(t)}</div><div class="mocknotes"><i></i><i></i><i></i><i></i><i></i><i></i></div></div></div></div>
<div class="card-body"><div class="card-top"><span>${num(i)} / ${t.kind}</span>${icon('out')}</div><h3>${t.name}<small>${t.en}</small></h3><p>${t.description}</p></div></a>`).join('')}</div></section>
</main><footer><span>GONGSIKAI NOTE / DESIGN STUDIES</span><span>本地演示 · 不连接生产数据库</span></footer>`;
write('./index.html',doc('十种笔记界面 · 方案总览','',read('./src/gallery.css'),gallery));
