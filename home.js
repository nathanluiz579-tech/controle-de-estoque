const CHAVE = "papelaria-minimalista";
let config = { abas: [], tiposMov: [], colunasMov: [], produtosIniciais: [] };
let dados = { produtos: [], mov: [], proximo: 1 };
let editando = null;

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reais = (n) => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dia = (ms) => new Date(ms).toLocaleDateString("pt-BR");
const hora = (ms) => new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// Salva alterações no navegador
function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    $("#aviso-salvar").hidden = true;
  } catch (e) {
    $("#aviso-salvar").hidden = false;
  }
}

// Monta abas, tipos de movimentação e colunas da tabela a partir do JSON
function montarListasFixas() {
  $("#menu-abas").innerHTML = config.abas
    .map((a, i) => `<button class="aba${i === 0 ? " ativa" : ""}" data-aba="${a.id}">${a.texto}</button>`)
    .join("");
  $("#m-tipo").innerHTML = config.tiposMov
    .map((t) => `<option value="${t.valor}">${t.texto}</option>`)
    .join("");
  $("#cabecalho-mov").innerHTML = config.colunasMov
    .map((c) => `<th>${c}</th>`)
    .join("");
}

// Troca de aba
function mostrar(nome) {
  config.abas.forEach((a) => ($("#" + a.id).hidden = a.id !== nome));
  document.querySelectorAll(".aba").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === nome));
}
$("#menu-abas").addEventListener("click", (e) => {
  const b = e.target.closest(".aba");
  if (b) mostrar(b.dataset.aba);
});

// Altera estoque e registra no histórico
function movimentar(p, tipo, qtd) {
  if (!Number.isInteger(qtd) || qtd < 1) return "Informe uma quantidade inteira maior que zero.";
  if (tipo === "saida" && qtd > p.qtd) return `Só há ${p.qtd} unidade(s) de “${p.nome}” em estoque.`;
  p.qtd += tipo === "saida" ? -qtd : qtd;
  dados.mov.unshift({ nome: p.nome, tipo, qtd, valor: tipo === "saida" ? p.preco * qtd : 0, t: Date.now() });
  dados.mov = dados.mov.slice(0, 200);
  salvar();
  desenhar();
  return "";
}

// Atualiza toda a interface
function desenhar() {
  const repor = dados.produtos.filter((p) => p.qtd <= p.min);
  const hoje = dia(Date.now());
  const vendido = dados.mov.filter((m) => m.tipo === "saida" && dia(m.t) === hoje).reduce((s, m) => s + m.valor, 0);

  // Cartões do painel
  const cartoes = [
    { titulo: "Produtos", valor: dados.produtos.length, alerta: false },
    { titulo: "Itens em estoque", valor: dados.produtos.reduce((s, p) => s + p.qtd, 0), alerta: false },
    { titulo: "Vendido hoje", valor: reais(vendido), alerta: false },
    { titulo: "Para repor", valor: repor.length, alerta: true }
  ];
  $("#cartoes").innerHTML = cartoes
    .map((c) => `<div class="cartao${c.alerta ? " alerta" : ""}"><span>${c.titulo}</span><b>${c.valor}</b></div>`)
    .join("");

  // Lista para repor
  $("#lista-repor").innerHTML = repor.length
    ? repor.map((p) => `<li class="${p.qtd === 0 ? "zero" : "baixo"}"><span class="info">${esc(p.nome)}<small>${p.qtd === 0 ? "Esgotado" : "Restam " + p.qtd}, avisa em ${p.min}</small></span></li>`).join("")
    : '<li class="vazio">Tudo certo! Nenhum produto está acabando.</li>';

  // Últimas movimentações
  $("#lista-ultimas").innerHTML = dados.mov.length
    ? dados.mov.slice(0, 3).map((m) => `<li><span class="info"><b class="${m.tipo}">${m.tipo === "saida" ? "Saída" : "Entrada"}</b> · ${m.qtd} × ${esc(m.nome)}</span><small>${hora(m.t)}</small></li>`).join("")
    : '<li class="vazio">Nenhuma movimentação ainda.</li>';

  // Lista de produtos
  const busca = $("#busca").value.toLowerCase();
  const lista = dados.produtos.filter((p) => p.nome.toLowerCase().includes(busca));
  $("#lista").innerHTML = lista.length
    ? lista.map((p) => {
        const classe = p.qtd === 0 ? "zero" : p.qtd <= p.min ? "baixo" : "";
        const aviso = p.qtd === 0 ? "Esgotado" : p.qtd <= p.min ? "Acabando" : "";
        return `<li class="${classe}">
          <span class="info">${esc(p.nome)}<small>${reais(p.preco)}${aviso ? ` · <span class="aviso">${aviso}</span>` : ""}</small></span>
          <div class="contador">
            <button data-acao="menos" data-id="${p.id}" ${p.qtd === 0 ? "disabled" : ""}>−</button>
            <b>${p.qtd}</b>
            <button data-acao="mais" data-id="${p.id}">＋</button>
          </div>
          <button class="mini" data-acao="editar" data-id="${p.id}">Editar</button>
        </li>`;
      }).join("")
    : '<li class="vazio">Nenhum produto encontrado.</li>';

  // Select de produtos e tabela de histórico
  const atual = $("#m-produto").value;
  $("#m-produto").innerHTML = dados.produtos.map((p) => `<option value="${p.id}">${esc(p.nome)} (${p.qtd})</option>`).join("");
  if (atual) $("#m-produto").value = atual;

  $("#tabela-mov").innerHTML = dados.mov.length
    ? dados.mov.map((m) => `<tr><td>${hora(m.t)}</td><td>${esc(m.nome)}</td><td class="${m.tipo}">${m.tipo === "saida" ? "Saída" : "Entrada"}</td><td>${m.qtd}</td><td>${m.tipo === "saida" ? reais(m.valor) : "—"}</td></tr>`).join("")
    : '<tr><td colspan="5" style="text-align:center;color:var(--suave)">O histórico está vazio.</td></tr>';
}

// Botões -, + e Editar
$("#lista").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const p = dados.produtos.find((x) => x.id == b.dataset.id);
  if (!p) return;
  if (b.dataset.acao === "editar") return abrir(p);
  movimentar(p, b.dataset.acao === "menos" ? "saida" : "entrada", 1);
});

// Abre janela de cadastro ou edição
function abrir(p) {
  editando = p || null;
  $("#titulo").textContent = p ? "Editar produto" : "Novo produto";
  $("#excluir").hidden = !p;
  $("#form").reset();
  $("#erro-form").textContent = "";
  if (p) {
    const f = $("#form").elements;
    f.nome.value = p.nome;
    f.qtd.value = p.qtd;
    f.min.value = p.min;
    f.preco.value = (p.preco || 0).toFixed(2).replace(".", ",");
  }
  $("#dialogo").showModal();
}
$("#novo").addEventListener("click", () => abrir(null));
$("#cancelar").addEventListener("click", () => $("#dialogo").close());

// Converte preço em texto (ex.: "4,90") para número
function lerNumero(texto) {
  let t = String(texto).trim().replace(/[^\d.,]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  return t === "" ? NaN : Number(t);
}

// Salva novo produto ou edição
$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = $("#form").elements;
  const nome = f.nome.value.trim();
  const qtd = Number(f.qtd.value), min = Number(f.min.value), preco = lerNumero(f.preco.value);
  const erro = $("#erro-form");
  if (!nome) return (erro.textContent = "Escreva o nome do produto.");
  if (f.qtd.value === "" || !Number.isInteger(qtd) || qtd < 0) return (erro.textContent = "Informe uma quantidade inteira em estoque.");
  if (isNaN(preco) || preco < 0) return (erro.textContent = "Informe o preço, por exemplo 4,90.");
  if (f.min.value === "" || !Number.isInteger(min) || min < 0) return (erro.textContent = "Informe um nível de aviso inteiro.");
  const novo = { nome, qtd, min, preco: Math.round(preco * 100) / 100 };
  if (editando) Object.assign(editando, novo);
  else dados.produtos.push({ id: dados.proximo++, ...novo });
  salvar();
  desenhar();
  $("#dialogo").close();
});

// Exclui produto
$("#excluir").addEventListener("click", () => {
  if (confirm(`Excluir “${editando.nome}”?`)) {
    dados.produtos = dados.produtos.filter((x) => x.id !== editando.id);
    salvar();
    desenhar();
    $("#dialogo").close();
  }
});

// Envio do formulário de movimentação
$("#form-mov").addEventListener("submit", (e) => {
  e.preventDefault();
  const p = dados.produtos.find((x) => x.id == $("#m-produto").value);
  const msg = $("#msg");
  if (!p) { msg.textContent = "Cadastre um produto primeiro."; msg.className = "erro"; return; }
  const tipo = $("#m-tipo").value, qtd = Number($("#m-qtd").value);
  const erro = movimentar(p, tipo, qtd);
  msg.textContent = erro || `${tipo === "saida" ? "Saída" : "Entrada"} registrada: ${qtd} × ${p.nome}. Agora há ${p.qtd}.`;
  msg.className = erro ? "erro" : "ok";
  if (!erro) $("#m-qtd").value = 1;
});

$("#busca").addEventListener("input", desenhar);

// Carrega dados.json (ou usa padrão se abrir sem servidor) e inicia
async function iniciar() {
  try {
    const resp = await fetch("js/dados.json");
    config = await resp.json();
  } catch (e) {
    config = {
      abas: [
        { id: "painel", texto: "Painel" },
        { id: "produtos", texto: "Produtos" },
        { id: "movimentacoes", texto: "Movimentações" }
      ],
      tiposMov: [
        { valor: "saida", texto: "Saída (venda)" },
        { valor: "entrada", texto: "Entrada (compra)" }
      ],
      colunasMov: ["Data", "Produto", "Tipo", "Qtd.", "Valor"],
      produtosIniciais: [
        { id: 1, nome: "Caderno universitário", qtd: 24, min: 10, preco: 29.9 },
        { id: 2, nome: "Caneta azul", qtd: 6, min: 30, preco: 2.5 },
        { id: 3, nome: "Lápis preto", qtd: 18, min: 8, preco: 1.8 },
        { id: 4, nome: "Papel sulfite A4", qtd: 3, min: 6, preco: 34 },
        { id: 5, nome: "Cola branca", qtd: 40, min: 12, preco: 6.5 },
        { id: 6, nome: "Pasta com elástico", qtd: 0, min: 8, preco: 8.9 }
      ]
    };
  }

  let salvo;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) {}

  if (salvo && salvo.produtos) {
    dados = { produtos: salvo.produtos, mov: salvo.mov || [], proximo: salvo.proximo || salvo.produtos.length + 1 };
  } else {
    dados = {
      produtos: structuredClone(config.produtosIniciais),
      mov: [],
      proximo: config.produtosIniciais.length + 1
    };
  }

  montarListasFixas();
  desenhar();
}

iniciar();