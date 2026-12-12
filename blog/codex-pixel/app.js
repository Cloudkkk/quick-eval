const byId = id => document.getElementById(id);
const profile = 'https://github.com/Cloudkkk';
const external = 'target="_blank" rel="noopener noreferrer"';
const paths = {
  search: '<circle cx="10.7" cy="10.7" r="7.6"/><path d="m16.5 16.5 4.8 4.8"/>',
  music: '<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
  moon: '<path d="M21 13.5A9.3 9.3 0 0 1 10.5 3a9.2 9.2 0 1 0 10.5 10.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  up: '<path d="M12 21V4m-7 7 7-7 7 7"/>',
  outward: '<path d="M5 19 19 5M6 5h13v13"/>',
  back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  git: '<path stroke="none" fill="currentColor" d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.6.1.8-.2.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.3 1.2-3.2-.1-.3-.5-1.5.2-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.9 0c2.2-1.5 3.2-1.2 3.2-1.2.7 1.6.3 2.8.2 3.1.7.9 1.2 1.9 1.2 3.2 0 4.5-2.8 5.5-5.4 5.8.4.4.8 1.1.8 2.2v3.3c0 .4.2.7.8.6A11.7 11.7 0 0 0 12 .6Z"/>'
};
const icon = name => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
const pixels = {
  book: `<path fill="#1c3656" d="M0 2h8v1h4V2h8v13h-7v1H7v-1H0z"/><path fill="#579fff" d="M1 5h18v9h-7v1H8v-1H1z"/><path fill="#fff" d="M2 3h5v1h2v9H7v-1H2zm16 0h-5v1h-2v9h2v-1h5z"/><path fill="#aacdf8" d="M3 5h4v1H3zm0 3h5v1H3zm10-3h4v1h-4zm-1 3h5v1h-5z"/>`,
  folder: `<path fill="#203653" d="M0 2h8v2h11v2h1v10H0z"/><path fill="#f3a94d" d="M1 3h6v2h11v2H1z"/><path fill="#ffda7a" d="M1 7h18v8H1z"/><path fill="#fff2c7" d="M1 7h18v2H1z"/>`
};
const pixelIcon = name => `<svg class="pixel" aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 20 18">${pixels[name]}</svg>`;
const glyphs = {
  H: ['1100011','1100011','1100011','1100011','1111111','1100011','1100011','1100011','1100011'],
  i: ['11','11','00','11','11','11','11','11','11'],
  ',': ['00','00','00','00','00','00','00','11','11','01','10'],
  ' ': ['000'],
  I: ['111111','111111','001100','001100','001100','001100','001100','111111','111111'],
  "'": ['11','11','01','10'],
  m: ['000000000','000000000','000000000','111101110','110111011','110010011','110010011','110010011','110010011'],
  C: ['0111110','1111111','1100011','1100000','1100000','1100000','1100011','1111111','0111110'],
  l: ['110','110','110','110','110','110','110','110','011'],
  o: ['000000','000000','000000','011110','110011','110011','110011','110011','011110'],
  u: ['000000','000000','000000','110011','110011','110011','110011','110011','011111'],
  d: ['000011','000011','000011','011111','110011','110011','110011','110011','011111'],
  k: ['110000','110000','110000','110011','110110','111100','111100','110110','110011']
};
function greeting() {
  let offset = 0;
  let strokes = '';
  for (const letter of "Hi, I'm Cloudkkk") {
    const rows = glyphs[letter];
    rows.forEach((row, index) => {
      for (const run of row.matchAll(/1+/g)) strokes += `M${offset+run.index} ${index}h${run[0].length}v1h-${run[0].length}z`;
    });
    offset += rows[0].length + 1;
  }
  return `<h1 aria-label="Hi, I'm Cloudkkk"><svg aria-hidden="true" viewBox="0 0 ${offset+6} 11"><path fill="currentColor" d="${strokes}"/><path class="cursor" fill="#2285e7" d="M${offset+0.5} 7.5h5v1.5h-5z"/></svg></h1>`;
}
const profileLinks = `<div class="profile-links"><a class="github" href="${profile}" ${external}>${icon('git')}GitHub${icon('outward')}</a><span>${icon('pin')}Beijing, China</span></div>`;
const hero = `<section class="hero"><div class="wrap">${greeting()}<p>前端开发者，喜欢音乐、养鱼和折腾有趣的东西。</p>${profileLinks}</div></section>`;
const projectOf = post => projects.find(project => project.repo === post.repo);
const postLink = post => `#post/${post.slug}`;
const repoLink = project => `${profile}/${project.repo}`;
const tag = post => `<span class="tag ${projectOf(post).art}">${post.category}</span>`;
const date = post => `<time title="关联仓库更新日期" datetime="${post.date}">${icon('calendar')}${post.date.replaceAll('-', '.')}</time>`;
function heading(kind, text, href, link) {
  return `<div class="section-title"><h2>${pixelIcon(kind)}${text}</h2>${href ? `<a href="${href}" ${href.startsWith('https') ? external : ''}>${link}${icon('arrow')}</a>` : ''}</div>`;
}
function cards(list) {
  return `<div class="grid">${list.map(post => `<a href="${postLink(post)}" class="card">
    <div class="cover"><div class="art ${projectOf(post).art}"></div></div>
    <div class="card-body"><div class="metadata">${tag(post)}${date(post)}</div><h3>${post.title}</h3><p>${post.intro}</p></div>
  </a>`).join('')}</div>`;
}
function repos(list) {
  return `<div class="grid">${list.map(project => `<a class="repo" href="${repoLink(project)}" ${external}>
    <h3>${icon('git')}${project.name}${icon('outward')}</h3><p>${project.description}</p>
    <span class="language ${project.language}">${project.language}</span></a>`).join('')}</div>`;
}
function home() {
  return `${hero}<div class="wrap"><section class="group">${heading('book','最新文章','#articles','全部文章')}${cards(posts.slice(0, 3))}</section>
    <section class="group">${heading('folder','开源项目','#projects','全部项目')}${repos(projects.slice(0, 3))}</section></div>`;
}
function archive(category) {
  const categories = ['全部', ...new Set(posts.map(post => post.category))];
  const current = categories.includes(category) ? category : '全部';
  const list = posts.filter(post => current === '全部' || post.category === current);
  return `<div class="wrap page-content"><h1>${pixelIcon('book')}全部文章</h1>
    <div class="filters">${categories.map(label => `<a href="#articles${label === '全部' ? '' : '/'+label}" ${current === label ? 'aria-current="true"' : ''}>${label}</a>`).join('')}</div>
    ${cards(list)}<p class="note">文章根据公开项目整理，日期取自对应仓库的推送记录。</p></div>`;
}
function projectPage() {
  return `<div class="wrap page-content">${heading('folder','开源项目',profile+'?tab=repositories','在 GitHub 查看')}${repos(projects)}</div>`;
}
function article(post) {
  const project = projectOf(post);
  const next = posts[(posts.indexOf(post)+1) % posts.length];
  return `<article class="wrap reading">
    <a class="back" href="#articles">${icon('back')}全部文章</a><h1>${post.title}</h1>
    <div class="metadata">${tag(post)}<span>项目更新于 ${post.date}</span></div>
    <div class="art ${project.art}"></div>
    ${post.sections.map(([title, ...body]) => `<h2>${title}</h2>${body.map(paragraph => `<p>${paragraph}</p>`).join('')}`).join('')}
    <div class="source">根据公开项目整理　<a href="${repoLink(project)}" ${external}>${project.repo} ${icon('outward')}</a></div>
    <a class="next" href="${postLink(next)}">下一篇　${next.title} ${icon('arrow')}</a>
  </article>`;
}
function about() {
  return `<div class="wrap reading about"><img width="76" src="assets/cloud.svg" alt=""><h1>你好，我是 Cloudkkk</h1>
    <p>我是一名前端开发者，喜欢音乐，也喜欢养鱼。这里记录我写过的工具、做过的小游戏，以及开发过程中遇到的具体问题。</p>
    <p>从 TypeScript、React 到 Node.js 和 Electron，我喜欢把想法做成能用的小东西。最近的几个项目里，有能看见对话上下文用量的插件，也有在本机生成专注力练习视频的编辑器。</p>
    <blockquote>Life is like a little horse crossing a river.</blockquote>
    <div class="art river"></div>${profileLinks}</div>`;
}

const finder = byId('finder');
const menu = byId('menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.innerHTML = icon(open ? 'close' : 'menu');
  byId('nav').classList.toggle('expanded', open);
}
function render() {
  const [route, slug] = location.hash.slice(1).split('/');
  const post = posts.find(item => item.slug === slug);
  const category = posts.find(item => encodeURIComponent(item.category) === slug)?.category;
  const pages = {home, articles: () => archive(category), projects: projectPage, about, post: () => article(post)};
  const active = Object.hasOwn(pages,route) && (route !== 'post' || post) ? route : 'home';
  byId('page').innerHTML = pages[active]();
  document.title = active === 'home' ? 'Cloudkkk 的个人博客' : `${byId('page').querySelector('h1,h2').textContent} · Cloudkkk`;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === `#${active === 'post' ? 'articles' : active}`) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  toggleMenu(false);
  finder.close();
  window.scrollTo(0,0);
}
function results() {
  const keyword = byId('query').value.trim().toLowerCase();
  const matches = [
    ...posts.map(post => ({name: post.title, description: post.category, href: postLink(post), terms: [post.repo,post.intro,...post.sections.flat()]})),
    ...projects.map(project => ({name: project.name, description: 'GitHub 项目', href: repoLink(project), terms: [project.repo,project.description,project.language]}))
  ].filter(item => [item.name,item.description,...item.terms].join(' ').toLowerCase().includes(keyword));
  byId('results').innerHTML = matches.map(item => `<a href="${item.href}" ${item.href.startsWith('https') ? external : ''}>${item.name}<small>${item.description}</small></a>`).join('') || '<p>没有找到匹配内容，试试「游戏」或「Codex」。</p>';
}
function search() {
  toggleMenu(false);
  byId('query').value = '';
  results();
  finder.showModal();
  byId('query').focus();
}
function theme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  const button = byId('theme');
  button.innerHTML = icon(dark ? 'sun' : 'moon');
  button.title = dark ? '切换到浅色模式' : '切换到深色模式';
  button.setAttribute('aria-label',button.title);
  try { localStorage.setItem('cloud-theme',dark ? 'dark' : 'light'); } catch {}
}
let audio;
let loop;
let noticeTimer;
function notify(message) {
  clearTimeout(noticeTimer);
  byId('notice').textContent = message;
  noticeTimer = setTimeout(() => byId('notice').textContent = '',2200);
}
function playPhrase() {
  const melody = [76,79,81,0,79,76,74,72,74,0,76,79,67,0,0,0,72,76,79,0,81,79,84,0,83,79,76,74,72,0,0,0];
  const bass = [48,55,57,52,53,48,55,48];
  function note(pitch, position, duration, volume) {
    if (!pitch) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + position * .25;
    oscillator.type = 'triangle';
    oscillator.frequency.value = 440 * 2 ** ((pitch-69)/12);
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume,start+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start+duration);
  }
  melody.forEach((pitch,index) => note(pitch,index,.8,.06));
  bass.forEach((pitch,index) => note(pitch,index*4,1.6,.085));
}
async function toggleMusic() {
  const button = byId('music');
  if (audio) {
    clearInterval(loop);
    audio.close();
    audio = null;
  } else {
    try {
      audio = new AudioContext();
      await audio.resume();
      if (!audio) return;
      playPhrase();
      loop = setInterval(playPhrase,8000);
    } catch {
      audio = null;
      notify('当前浏览器无法播放背景音乐');
      return;
    }
  }
  button.setAttribute('aria-pressed',String(Boolean(audio)));
  button.title = audio ? '暂停背景音乐' : '播放背景音乐';
  button.setAttribute('aria-label',button.title);
  notify(audio ? '正在播放 · 小马过河' : '背景音乐已暂停');
}
document.querySelectorAll('[data-icon]').forEach(element => element.innerHTML = icon(element.dataset.icon));
let initialDark = false;
try { initialDark = localStorage.getItem('cloud-theme') === 'dark'; } catch {}
theme(initialDark);
byId('theme').onclick = () => theme(!document.documentElement.classList.contains('dark'));
byId('music').onclick = toggleMusic;
byId('top').onclick = () => window.scrollTo(0,0);
byId('search').onclick = search;
byId('close').onclick = () => finder.close();
byId('query').oninput = results;
byId('query-form').onsubmit = event => {
  event.preventDefault();
  byId('results').querySelector('a')?.click();
};
finder.onclick = event => {
  if (event.target === finder || event.target.closest('a')) finder.close();
};
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!menu.contains(event.target) && menu.getAttribute('aria-expanded') === 'true') toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggleMenu(false);
  if (!finder.open && (event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'))) {
    event.preventDefault();
    search();
  }
});
window.addEventListener('hashchange', render);
render();
