// Área do administrador: livros, seções, tráfego e links de divulgação.
{
const T = window.Thilfa, { $, esc, plano, seguro } = T, raiz = $('#admin');
let D, aba = 'livros', dias = 30, busca = '', soPendentes = false;

raiz.innerHTML = `<style>
#admin{min-height:100dvh;background:var(--papel);padding-bottom:60px}
#admin header{background:var(--indigo);color:#fff;padding-block:14px 0}
#admin header>div{display:flex;justify-content:space-between;align-items:center;gap:8px 16px;flex-wrap:wrap}
#admin header b{font:800 20px "Playfair Display",serif}
#admin .link{min-height:44px;text-decoration:underline;font-weight:500;padding:0 4px}
#abas{gap:4px;margin-top:8px}#abas button{flex:none;min-height:46px;padding:0 16px;font-weight:700;border-radius:12px 12px 0 0}
#abas [aria-selected=true]{background:var(--papel);color:var(--tinta)}
#exemplo{background:var(--sol);padding-block:10px;font-size:15px}
#painel{padding-top:26px}
#painel h2{font-size:30px}
.linha{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-block:16px}
.linha input[type=search]{flex:1 1 220px}
#admin input:not([type=checkbox]):not([type=file]),#admin textarea,#admin select{width:100%;min-height:46px;border:2px solid #8b84a3;border-radius:10px;background:#fff;padding:9px 12px;font-size:16px}
#admin textarea{min-height:110px;resize:vertical}
#admin input[type=checkbox]{width:22px;height:22px;accent-color:var(--indigo);flex:none;margin:0}
.linhas{list-style:none;margin:0;padding:0}.linhas li{border-top:1px solid #1a153026}
.item{display:grid;grid-template-columns:46px 1fr auto;gap:12px;align-items:center;width:100%;text-align:left;padding:10px 0}
.item .capa{width:46px;box-shadow:none}.item .semcapa{font-size:0;height:69px}.item .semcapa small{display:none}
.item small{display:block;opacity:.78;font-size:14px}.item .pend{color:#a33a12;opacity:1;font-weight:500}
.tag{background:var(--creme);border-radius:99px;padding:3px 10px;font-size:14px;font-weight:700;white-space:nowrap}
#entrar{max-width:420px;margin:0 auto;padding:12vh 16px;display:grid;gap:16px}
#admin .erro{color:#b3261e;font-weight:700}
form.ficha{display:grid;gap:16px}form.ficha label,#entrar label{display:grid;gap:5px;font-weight:700}form.ficha label small{font-weight:400;opacity:.8}
.duas{display:grid;gap:16px}@media(min-width:720px){.duas{grid-template-columns:1fr 1fr}}
fieldset{border:0;padding:0;margin:0}legend{font-weight:700;margin-bottom:6px;padding:0}
.marcas{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:2px 14px}
form.ficha .marca{display:flex;gap:10px;align-items:center;min-height:44px;font-weight:500}
.capaEd{display:grid;grid-template-columns:110px 1fr;gap:16px;align-items:start}.capaEd .capa{width:110px}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:18px;margin-block:20px 30px;background:var(--indigo);color:#fff;border-radius:18px;padding:22px}
.nums b{display:block;font:700 46px/1 "Barlow Condensed",sans-serif;color:var(--limao)}
.quadros{display:grid;gap:34px 40px}@media(min-width:760px){.quadros{grid-template-columns:1fr 1fr}.larga{grid-column:1/3}}
.quadros h3{font-size:21px;margin-bottom:4px}.quadros p{font-size:15px;opacity:.8;margin-bottom:8px}
.barra{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:6px 0;font-size:15px}
.barra i{grid-column:1/3;height:9px;border-radius:0 4px 4px 0;background:var(--indigo);width:var(--v)}
.barra b{font-variant-numeric:tabular-nums}
.colunas{display:flex;align-items:flex-end;gap:2px;height:150px;border-bottom:2px solid var(--tinta)}
.colunas i{flex:1;background:var(--indigo);height:var(--v);border-radius:3px 3px 0 0;min-height:1px}.colunas i:hover{background:var(--coral)}
.eixo{display:flex;justify-content:space-between;font-size:14px;margin-top:4px}
#editor{padding:22px 20px 40px;width:min(760px,100vw)}
</style><div id="tela"></div><dialog id="editor"></dialog>`;
const tela = $('#tela'), editor = $('#editor');

// Na prévia as mudanças valem só enquanto a página está aberta.
const slug = (t) => plano(t).replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'item';
const demo = {
  async dados() { return D || { ...T.dados, livros: T.dados.livros.map((l) => ({ ...l })), secoes: T.dados.secoes.map((s) => ({ ...s })) }; },
  livro(id, c) { const n = { ...c, slug: id ? undefined : slug(c.titulo) }; if (c.capaDados) n.capa = c.capaDados; delete n.capaDados; if (id) { delete n.slug; Object.assign(D.livros.find((l) => l.id === id), n); } else D.livros.push({ ...n, id: Math.max(0, ...D.livros.map((l) => l.id)) + 1, curtidas: 0 }); },
  apagarLivro(id) { D.livros = D.livros.filter((l) => l.id !== id); },
  secao(id, c) { if (id) Object.assign(D.secoes.find((s) => s.id === id), c); else D.secoes.push({ id: slug(c.nome) + D.secoes.length, ordem: D.secoes.length + 1, ...c }); D.secoes.sort((a, b) => a.ordem - b.ordem); },
  apagarSecao(id) { D.secoes = D.secoes.filter((s) => s.id !== id); D.livros.forEach((l) => { l.secoes = l.secoes.filter((s) => s !== id); }); },
  publicar() { T.dados.livros = D.livros.filter((l) => l.ativo).map((l) => ({ ...l })); T.dados.secoes = D.secoes; T.dados.config = D.config; T.recarregar(); },
  trafego(d) { // números inventados, só para mostrar o painel
    const s = (i) => (Math.sin(i * 12.9898) * 43758.5453) % 1, al = (i, a, b) => Math.round(a + Math.abs(s(i)) * (b - a));
    const dia = Array.from({ length: d }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - d + 1 + i); return { nome: iso(x), n: al(i + 3, 6, 34) }; });
    const v = dia.reduce((a, x) => a + x.n, 0), p = (l) => l.map(([nome, q]) => ({ nome, n: Math.round(v * q) })), tl = (k, m) => [0, 1, 2, 3, 4, 5].map((i) => ({ nome: D.livros[(i * k + 10) % D.livros.length].titulo, n: Math.round(v * m / (i + 2)) }));
    return { dias: d, dia, total: { visitantes: Math.round(v * .71), visitas: v, livros: Math.round(v * 1.6), comprar: Math.round(v * .19), novas: Math.round(v * .64), curtidas: Math.round(v * .3) },
      hora: Array.from({ length: 24 }, (_, h) => ({ nome: h, n: Math.round(v * [.01, .005, .002, .002, .003, .01, .02, .03, .04, .04, .04, .05, .07, .05, .04, .04, .04, .05, .06, .08, .1, .1, .07, .04][h]) })),
      origem: p([['Instagram', .46], ['Direto', .2], ['WhatsApp', .15], ['Google', .11], ['Skoob', .05]]).map((o, i) => ({ ...o, comprar: Math.round(o.n * [.2, .12, .31, .16, .22][i]) })),
      pais: p([['BR', .93], ['PT', .05], ['US', .02]]), estado: p([['Tocantins', .52], ['São Paulo', .14], ['Goiás', .11], ['Distrito Federal', .07]]), cidade: p([['Palmas', .44], ['São Paulo', .1], ['Goiânia', .09], ['Brasília', .07], ['Araguaína', .05]]),
      aparelho: p([['Celular', .81], ['Computador', .16], ['Tablet', .03]]), idioma: p([['pt-BR', .94], ['en-US', .04]]),
      buscas: p([['rachel reid', .08], ['fantasia', .06], ['brasil', .05], ['luto', .03]]), semResultado: p([['machado de assis', .03], ['duna', .02], ['clarice lispector', .02]]), abertos: tl(7, .4), comprados: tl(5, .08), secoes: D.secoes.slice(0, 6).map((x, i) => ({ nome: x.nome, n: Math.round(v * .3 / (i + 1)) })), curtidos: tl(11, .1) };
  },
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const acao = async (local, rota, metodo, corpo) => { if (T.demo) { local(); return; } await T.api('admin/' + rota, metodo, corpo); D = await T.api('admin/dados'); };

function telaEntrar(msg = '') {
  tela.innerHTML = `<form id="entrar"><h1>Administrar a estante</h1><label>Senha<input type="password" id="senha" autocomplete="current-password" required></label><p class="erro" role="alert">${esc(msg)}</p><button class="botao">Entrar</button><a href="/">Voltar ao site</a></form>`;
  $('#entrar').addEventListener('submit', async (e) => { e.preventDefault(); try { await T.api('admin/entrar', 'POST', { senha: $('#senha').value }); iniciar(); } catch (x) { telaEntrar(x.message); } });
  $('#senha').focus();
}
async function iniciar() {
  try { D = T.demo ? await demo.dados() : await T.api('admin/dados'); } catch (e) { telaEntrar(e.status === 401 ? '' : e.message); return; }
  tela.innerHTML = `<header class="faixa"><div><b>Administrar a estante</b><span><button class="link" id="verSite">Ver o site</button>${T.demo ? '' : ' <button class="link" id="sair">Sair</button>'}</span></div>
  <nav id="abas" class="fila" role="tablist">${[['livros', 'Livros'], ['secoes', 'Seções'], ['trafego', 'Tráfego'], ['divulgar', 'Divulgar']].map(([k, n]) => `<button role="tab" data-aba="${k}">${n}</button>`).join('')}</nav></header>
  ${T.demo ? '<p id="exemplo" class="faixa">Prévia: o que você mudar aqui some ao recarregar, e os números de tráfego são inventados.</p>' : ''}<main id="painel" class="faixa"></main>`;
  $('#verSite').onclick = () => { if (T.demo) { demo.publicar(); location.hash = ''; scrollTo(0, 0); } else location.href = '/'; };
  if (!T.demo) $('#sair').onclick = async () => { await T.api('admin/sair', 'POST', {}); telaEntrar(); };
  $('#abas').onclick = (e) => { const b = e.target.closest('[data-aba]'); if (b) { aba = b.dataset.aba; mostrar(); } };
  mostrar();
}
const mostrar = () => { document.querySelectorAll('#abas button').forEach((b) => b.setAttribute('aria-selected', b.dataset.aba === aba)); ({ livros: abaLivros, secoes: abaSecoes, trafego: abaTrafego, divulgar: abaDivulgar })[aba](); };

// ---------- livros ----------
const falta = (l) => [l.nota, !l.trecho && 'Sem trecho', !l.sinopse && 'Sem sinopse', !l.capa && 'Sem capa', !l.comprar && 'Sem link de compra'].filter(Boolean);
function abaLivros() {
  $('#painel').innerHTML = `<div class="linha" style="margin-top:0;justify-content:space-between"><h2>${D.livros.length} livros</h2><button class="botao" id="novoLivro">Cadastrar livro</button></div>
  <div class="linha"><input type="search" id="buscaAdm" placeholder="Título, autor ou nota" aria-label="Buscar no cadastro" value="${esc(busca)}"><label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="pend" ${soPendentes ? 'checked' : ''}> Só com dados a conferir</label></div><ul class="linhas" id="listaAdm"></ul>
  <form class="linha" id="fPaginas"><label for="totalPaginas"><b>Total de páginas lidas</b> (aparece no topo do site)</label><input id="totalPaginas" type="number" min="0" value="${+D.config.paginas}" style="width:130px"><button class="botao claro">Salvar total</button></form>`;
  const listar = () => {
    const ls = D.livros.filter((l) => plano(l.titulo + l.autor + l.nota).includes(plano(busca)) && (!soPendentes || l.nota)).sort((a, b) => b.id - a.id);
    $('#listaAdm').innerHTML = ls.map((l) => `<li><button class="item" data-ed="${+l.id}">${T.capa(l)}<span><b>${esc(l.titulo)}</b><small>${esc(l.autor)}</small><small class="${l.nota ? 'pend' : ''}">${esc(falta(l)[0] || '')}</small></span><span class="tag">${l.ativo ? `${+l.curtidas} ♥` : 'Oculto'}</span></button></li>`).join('') || '<li style="padding:20px 0">Nenhum livro encontrado.</li>';
  };
  listar();
  $('#buscaAdm').oninput = (e) => { busca = e.target.value; listar(); };
  $('#pend').onchange = (e) => { soPendentes = e.target.checked; listar(); };
  $('#listaAdm').onclick = (e) => { const b = e.target.closest('[data-ed]'); if (b) editarLivro(D.livros.find((l) => l.id === +b.dataset.ed)); };
  $('#novoLivro').onclick = () => editarLivro();
  $('#fPaginas').onsubmit = async (e) => { e.preventDefault(); const paginas = +$('#totalPaginas').value; try { await acao(() => { D.config = { paginas }; }, 'config', 'PUT', { paginas }); T.avisar('Total salvo'); } catch (x) { T.avisar(x.message); } };
}
const campo = (id, rot, v, extra = '', dica = '') => `<label>${rot}${dica ? `<small>${dica}</small>` : ''}<input id="${id}" value="${esc(v)}" ${extra}></label>`;
function editarLivro(l) {
  const n = l || { titulo: '', autor: '', paises: [], ano: '', temas: [], sinopse: '', trecho: '', comprar: '', capa: '', cor: '#32256e', lido: new Date().getFullYear(), ativo: 1, nota: '', secoes: [] };
  let capaDados = null, corNova = n.cor;
  editor.innerHTML = `<div class="fechar" style="margin:-10px -8px 0"><button type="button" id="xEd" aria-label="Fechar sem salvar">×</button></div><form class="ficha" id="fLivro"><h2 style="padding-right:60px">${l ? 'Editar livro' : 'Cadastrar livro'}</h2>
  ${campo('lTitulo', 'Título', n.titulo, 'required maxlength="200"')}${campo('lAutor', 'Autor', n.autor, 'required maxlength="200"')}
  <div><button type="button" class="botao claro" id="buscarDados">Buscar capa e dados na internet</button><div id="achadosDados" style="margin-top:10px" aria-live="polite"></div></div>
  <div class="capaEd"><div id="verCapa">${T.capa(n)}</div><div style="display:grid;gap:12px"><label>Enviar imagem da capa<input type="file" id="lArquivo" accept="image/*"></label>${campo('lCapa', 'Ou endereço da imagem', n.capa, 'placeholder="https://"')}</div></div>
  <div class="duas">${campo('lPaises', 'Nacionalidade do autor', n.paises.join(', '), 'list="paises"', 'Separe por vírgula')}${campo('lTemas', 'Temas', n.temas.join(', '), '', 'Separe por vírgula. Não aparecem na página, mas a busca encontra')}${campo('lAno', 'Ano de publicação', n.ano, 'type="number"')}${campo('lLido', 'Lido em', n.lido, 'type="number"')}</div>
  <datalist id="paises">${[...new Set(D.livros.flatMap((x) => x.paises))].sort().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
  <fieldset><legend>Seções</legend><div class="marcas">${D.secoes.map((s) => `<label class="marca"><input type="checkbox" name="sec" value="${esc(s.id)}" ${n.secoes.includes(s.id) ? 'checked' : ''}>${esc(s.nome)}</label>`).join('')}</div></fieldset>
  <label>Sinopse<textarea id="lSinopse">${esc(n.sinopse)}</textarea></label>
  <label>Trecho<small>Aparece na página do livro e entra na busca</small><textarea id="lTrecho">${esc(n.trecho)}</textarea></label>
  ${campo('lComprar', 'Link para comprar', n.comprar, 'type="url" placeholder="https://"')}
  ${campo('lNota', 'Nota só para você', n.nota, '', 'Não aparece no site')}
  <label class="marca"><input type="checkbox" id="lAtivo" ${n.ativo ? 'checked' : ''}>Mostrar no site</label>
  <p class="erro" id="erroLivro" role="alert"></p><div class="acoes"><button class="botao">Salvar livro</button>${l ? '<button type="button" class="botao claro" id="apagar">Excluir livro</button>' : ''}</div></form>`;
  editor.showModal(); editor.scrollTop = 0;
  const ver = () => { const u = $('#lCapa').value.trim(); $('#verCapa').innerHTML = T.capa({ ...n, titulo: $('#lTitulo').value, autor: $('#lAutor').value, capa: capaDados || (seguro(u) || /^capas?\//.test(u) ? u : ''), cor: corNova }); };
  $('#xEd').onclick = () => editor.close();
  $('#lCapa').onchange = () => { capaDados = null; ver(); };
  $('#lArquivo').onchange = async (e) => {
    const a = e.target.files[0]; if (!a) return;
    try { const r = await reduzir(a); capaDados = r.dados; corNova = r.cor; ver(); } catch { $('#erroLivro').textContent = 'Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.'; }
  };
  $('#buscarDados').onclick = async () => {
    const q = `${$('#lTitulo').value} ${$('#lAutor').value}`.trim(), cx = $('#achadosDados');
    if (!q) { cx.textContent = 'Preencha o título primeiro.'; return; }
    cx.textContent = 'Buscando…';
    const rs = await procurar(q);
    if (!rs.length) { cx.textContent = 'Nada encontrado agora. Você pode enviar a imagem e preencher os campos à mão.'; return; }
    cx.innerHTML = `<p>Toque no resultado certo para usar a capa e completar os campos vazios.</p><ul class="linhas">${rs.map((r, i) => `<li><button type="button" class="item" data-r="${i}">${T.capa(r)}<span><b>${esc(r.titulo)}</b><small>${esc(r.autor)}${r.ano ? `, ${esc(r.ano)}` : ''}</small></span></button></li>`).join('')}</ul>`;
    cx.onclick = (e) => { const b = e.target.closest('[data-r]'); if (!b) return; const r = rs[b.dataset.r]; if (r.capa) { $('#lCapa').value = r.capa; capaDados = null; } for (const [id, v] of [['lTitulo', r.titulo], ['lAutor', r.autor], ['lAno', r.ano]]) if (!$('#' + id).value && v) $('#' + id).value = v; ver(); cx.textContent = 'Pronto. Confira os campos antes de salvar: o ano pode ser o da edição.'; };
  };
  $('#fLivro').onsubmit = async (e) => {
    e.preventDefault();
    const sep = (id) => $('#' + id).value.split(',').map((x) => x.trim()).filter(Boolean), num = (id) => ($('#' + id).value ? +$('#' + id).value : null), v = (id) => $('#' + id).value.trim();
    const c = { titulo: v('lTitulo'), autor: v('lAutor'), paises: sep('lPaises'), temas: sep('lTemas'), ano: num('lAno'), lido: num('lLido'), sinopse: v('lSinopse'), trecho: v('lTrecho'), comprar: v('lComprar'), capa: v('lCapa'), cor: corNova, nota: v('lNota'), ativo: $('#lAtivo').checked ? 1 : 0, secoes: [...editor.querySelectorAll('[name=sec]:checked')].map((x) => x.value) };
    if (capaDados) c.capaDados = capaDados;
    const b = e.submitter; if (b) b.disabled = true;
    try { await acao(() => demo.livro(l?.id, c), l ? 'livros/' + l.id : 'livros', l ? 'PUT' : 'POST', c); editor.close(); mostrar(); T.avisar('Livro salvo'); } catch (x) { $('#erroLivro').textContent = x.message; if (b) b.disabled = false; }
  };
  if (l) $('#apagar').onclick = (e) => confirmar(e.target, 'Excluir de vez, com as curtidas', async () => { await acao(() => demo.apagarLivro(l.id), 'livros/' + l.id, 'DELETE'); editor.close(); mostrar(); T.avisar('Livro excluído'); });
}
// Primeiro toque arma, segundo confirma.
function confirmar(b, texto, fn) { if (b.dataset.armado) { b.disabled = true; fn().catch((x) => { T.avisar(x.message); b.disabled = false; }); return; } b.dataset.armado = 1; const antes = b.textContent; b.textContent = texto; b.classList.add('perigo'); setTimeout(() => { delete b.dataset.armado; b.textContent = antes; b.classList.remove('perigo'); }, 5000); }
async function reduzir(arq) {
  const im = await createImageBitmap(arq), e = Math.min(1, 480 / im.width, 760 / im.height), c = document.createElement('canvas');
  c.width = Math.round(im.width * e); c.height = Math.round(im.height * e);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
  const p = x.getImageData(0, 0, c.width, c.height).data; let r = 0, g = 0, b = 0, t = 0;
  for (let i = 0; i < p.length; i += 64) { const w = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) + 4; r += p[i] * w; g += p[i + 1] * w; b += p[i + 2] * w; t += w; }
  return { dados: c.toDataURL('image/jpeg', .84), cor: '#' + [r, g, b].map((v) => Math.round(v / t).toString(16).padStart(2, '0')).join('') };
}
async function procurar(q) {
  const pega = async (u) => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); };
  try {
    const j = await pega('https://www.googleapis.com/books/v1/volumes?maxResults=6&country=BR&q=' + encodeURIComponent(q));
    const rs = (j.items || []).map(({ volumeInfo: v }) => ({ titulo: v.title || '', autor: (v.authors || []).join(' e '), ano: parseInt(v.publishedDate, 10) || '', capa: seguro((v.imageLinks?.thumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', '')) }));
    if (rs.length) return rs;
  } catch { /* tenta a Open Library */ }
  try { const j = await pega('https://openlibrary.org/search.json?limit=6&fields=title,author_name,first_publish_year,cover_i&q=' + encodeURIComponent(q)); return j.docs.map((d) => ({ titulo: d.title, autor: (d.author_name || []).join(' e '), ano: d.first_publish_year || '', capa: d.cover_i ? `https://covers.openlibrary.org/b/id/${+d.cover_i}-L.jpg` : '' })); } catch { return []; }
}

// ---------- seções ----------
function abaSecoes() {
  const n = (id) => D.livros.filter((l) => l.secoes.includes(id)).length;
  $('#painel').innerHTML = `<div class="linha" style="margin-top:0;justify-content:space-between"><h2>${D.secoes.length} seções</h2><button class="botao" id="novaSecao">Criar seção</button></div><p>Toque numa seção para mudar o nome e escolher os livros. Seções sem livros não aparecem no site.</p>
  <ul class="linhas" style="margin-top:16px">${D.secoes.map((s) => `<li><button class="item" style="grid-template-columns:1fr auto" data-s="${esc(s.id)}"><span><b>${esc(s.nome)}</b><small>${esc(s.descricao)}</small></span><span class="tag">${n(s.id)} ${n(s.id) === 1 ? 'livro' : 'livros'}</span></button></li>`).join('')}</ul>`;
  $('#novaSecao').onclick = () => editarSecao();
  $('#painel ul').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) editarSecao(D.secoes.find((s) => s.id === b.dataset.s)); };
}
function editarSecao(s) {
  editor.innerHTML = `<div class="fechar" style="margin:-10px -8px 0"><button type="button" id="xEd" aria-label="Fechar sem salvar">×</button></div><form class="ficha" id="fSecao"><h2 style="padding-right:60px">${s ? 'Editar seção' : 'Criar seção'}</h2>
  ${campo('sNome', 'Nome', s?.nome || '', 'required maxlength="80"')}${campo('sDesc', 'Descrição', s?.descricao || '', 'maxlength="200"')}${s ? campo('sOrdem', 'Posição', s.ordem, 'type="number"', 'Números menores aparecem primeiro') : ''}
  ${s ? `<fieldset><legend>Livros nesta seção</legend><div class="marcas">${D.livros.map((l) => `<label class="marca"><input type="checkbox" name="liv" value="${+l.id}" ${l.secoes.includes(s.id) ? 'checked' : ''}><span>${esc(l.titulo)}</span></label>`).join('')}</div></fieldset>` : '<p>Depois de criar, abra a seção para escolher os livros.</p>'}
  <p class="erro" id="erroSecao" role="alert"></p><div class="acoes"><button class="botao">Salvar seção</button>${s ? '<button type="button" class="botao claro" id="apagarS">Excluir seção</button>' : ''}</div></form>`;
  editor.showModal(); editor.scrollTop = 0;
  $('#xEd').onclick = () => editor.close();
  $('#fSecao').onsubmit = async (e) => {
    e.preventDefault(); const b = e.submitter; if (b) b.disabled = true;
    const c = { nome: $('#sNome').value.trim(), descricao: $('#sDesc').value.trim(), ordem: s ? +$('#sOrdem').value : undefined }; if (!s) delete c.ordem;
    if (s) c.livros = [...editor.querySelectorAll('[name=liv]:checked')].map((x) => +x.value);
    try {
      await acao(() => { const ids = c.livros; delete c.livros; demo.secao(s?.id, c); if (s) D.livros.forEach((l) => { l.secoes = l.secoes.filter((x) => x !== s.id); if (ids.includes(l.id)) l.secoes.push(s.id); }); }, s ? 'secoes/' + encodeURIComponent(s.id) : 'secoes', s ? 'PUT' : 'POST', c);
      editor.close(); mostrar(); T.avisar('Seção salva');
    } catch (x) { $('#erroSecao').textContent = x.message; if (b) b.disabled = false; }
  };
  if (s) $('#apagarS').onclick = (e) => confirmar(e.target, 'Excluir a seção (os livros ficam)', async () => { await acao(() => demo.apagarSecao(s.id), 'secoes/' + encodeURIComponent(s.id), 'DELETE'); editor.close(); mostrar(); T.avisar('Seção excluída'); });
}

// ---------- tráfego ----------
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const pais = (c) => { try { return new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(c); } catch { return c; } };
const barras = (tit, l, dica = '', extra) => { const m = Math.max(1, ...l.map((x) => x.n)); return `<section><h3>${tit}</h3>${dica ? `<p>${dica}</p>` : ''}${l.map((x) => `<div class="barra"><span>${esc(x.nome)}</span><b>${num(x.n)}${extra ? extra(x) : ''}</b><i style="--v:${Math.max(1, x.n / m * 100)}%"></i></div>`).join('') || '<p>Ainda sem dados neste período.</p>'}</section>`; };
const colunas = (tit, l, rot, pontas) => { const m = Math.max(1, ...l.map((x) => x.n)), pico = l.reduce((a, x) => (x.n > a.n ? x : a), l[0]); return `<section class="larga"><h3>${tit}</h3><p>${pico.n ? `Pico: ${rot(pico)}, com ${num(pico.n)} ${pico.n === 1 ? 'visita' : 'visitas'}` : 'Ainda sem visitas neste período.'}</p><div class="colunas">${l.map((x) => `<i style="--v:${x.n / m * 100}%" title="${rot(x)}: ${num(x.n)}"></i>`).join('')}</div><div class="eixo">${pontas.map((p) => `<span>${p}</span>`).join('')}</div></section>`; };
async function abaTrafego() {
  const p = $('#painel'); p.innerHTML = '<p>Carregando…</p>';
  let t; try { t = T.demo ? demo.trafego(dias) : await T.api('admin/trafego?dias=' + dias); } catch (e) { if (e.status === 401) telaEntrar('Sua sessão terminou. Entre de novo.'); else p.innerHTML = `<p class="erro">${esc(e.message)}</p>`; return; }
  if (aba !== 'trafego') return;
  const br = (d) => d.slice(8) + '/' + d.slice(5, 7), mapa = Object.fromEntries(t.dia.map((x) => [x.nome, x.n]));
  const serie = Array.from({ length: t.dias }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - t.dias + 1 + i); const k = iso(x); return { nome: k, n: mapa[k] || 0 }; });
  const h = Object.fromEntries(t.hora.map((x) => [x.nome, x.n])), horas = Array.from({ length: 24 }, (_, i) => ({ nome: i, n: h[i] || 0 }));
  p.innerHTML = `<div class="linha" style="margin-top:0;justify-content:space-between"><h2>Quem visita a estante</h2><select id="periodo" aria-label="Período" style="width:auto"><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Último ano</option></select></div>
  <div class="nums">${[['visitas', 'visitas'], ['visitantes', 'visitantes por dia, somados'], ['novas', 'visitas de gente nova'], ['livros', 'livros abertos'], ['comprar', 'cliques para comprar'], ['curtidas', 'curtidas']].map(([k, n]) => `<div><b>${num(t.total[k])}</b>${n}</div>`).join('')}</div>
  <div class="quadros">${barras('De onde chegam', t.origem, 'Visitas e, ao lado, cliques para comprar', (x) => ` <span style="font-weight:400">/ ${num(x.comprar)}</span>`)}${barras('Livros mais abertos', t.abertos)}
  ${colunas('Visitas por dia', serie, (x) => br(x.nome), [br(serie[0].nome), 'hoje'])}
  ${barras('Estados', t.estado)}${barras('Cidades', t.cidade, 'Localização aproximada pela conexão')}
  ${colunas('Horário das visitas', horas, (x) => x.nome + 'h', ['0h', '6h', '12h', '18h', '23h'])}
  ${barras('O que buscam', t.buscas)}${barras('Buscaram e não acharam', t.semResultado, 'Boas pistas para as próximas leituras')}
  ${barras('Levaram à compra', t.comprados)}${barras('Mais curtidos', t.curtidos, 'Desde o início')}${barras('Seções mais visitadas', t.secoes)}${barras('Aparelho', t.aparelho)}${barras('Países', t.pais.map((x) => ({ ...x, nome: pais(x.nome) })))}${barras('Idioma do navegador', t.idioma)}</div>`;
  $('#periodo').value = dias; $('#periodo').onchange = (e) => { dias = +e.target.value; abaTrafego(); };
}

// ---------- divulgar ----------
function abaDivulgar() {
  $('#painel').innerHTML = `<h2>Links para divulgar</h2><p style="margin-top:8px;max-width:62ch">Aplicativos como Instagram e WhatsApp costumam esconder de onde a pessoa veio. Use um destes links em cada rede e a origem aparece certa no painel de tráfego.</p>
  <form class="ficha" style="margin-top:20px;max-width:620px"><label>Onde você vai publicar<select id="rede">${['Instagram', 'WhatsApp', 'TikTok', 'Facebook', 'Threads', 'X', 'YouTube', 'Skoob', 'Telegram'].map((r) => `<option>${r}</option>`).join('')}</select></label>
  <label>O que você quer mostrar<select id="alvo"><option value="">A estante inteira</option>${D.livros.filter((l) => l.ativo).map((l) => `<option value="${esc(l.slug)}">${esc(l.titulo)}</option>`).join('')}</select></label><label>Link<input id="saida" readonly></label><button class="botao" style="justify-self:start">Copiar link</button></form>`;
  const base = T.demo ? 'https://seu-site.com.br' : location.origin, faz = () => { $('#saida').value = `${base}/${$('#alvo').value ? 'livro/' + $('#alvo').value : ''}?de=${$('#rede').value.toLowerCase()}`; };
  faz(); $('#rede').onchange = $('#alvo').onchange = faz; $('#painel form').onsubmit = (e) => { e.preventDefault(); T.copiar($('#saida').value); };
}
T.abrirAdmin = iniciar;
}
