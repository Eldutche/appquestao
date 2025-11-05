const API_BASE_URL = window.location.origin + "/api";



// Estado da aplicação
let currentQuestionIndex = 0;
let quizQuestions = [];
let questaoEditando = null;

// Elementos DOM (pega dinamicamente no init para evitar erros se não existirem)
let navButtons,
  sections,
  questoesGrid,
  modalQuestao,
  modalConfirmacao,
  formQuestao;

// Inicialização
document.addEventListener("DOMContentLoaded", function () {
  // Buscar elementos após DOM carregado
  navButtons = document.querySelectorAll(".nav-btn");
  sections = document.querySelectorAll(".section");
  questoesGrid = document.getElementById("questoes-grid");
  modalQuestao = document.getElementById("modal-questao");
  modalConfirmacao = document.getElementById("modal-confirmacao");
  formQuestao = document.getElementById("form-questao");

  initializeApp();
  setupEventListeners();
  loadQuestoes();
});

// Inicialização da aplicação
function initializeApp() {
  if (!navButtons) return;
  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const sectionId = btn.dataset.section;
      showSection(sectionId);

      // Atualiza estado visual
      navButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      // Ao abrir dashboard - recarrega
      if (sectionId === "dashboard") {
        loadDashboard();
      }
    });
  });
}

// Debug: Verificar se os elementos de filtro existem
function checkQuizFilters() {
  const elementos = {
    "quiz-filtro-materia": document.getElementById("quiz-filtro-materia"),
    "quiz-filtro-assunto": document.getElementById("quiz-filtro-assunto"),
    "quiz-filtro-banca": document.getElementById("quiz-filtro-banca"),
    "btn-iniciar-quiz": document.getElementById("btn-iniciar-quiz"),
  };

  console.log("Elementos do quiz:", elementos);

  // Verificar se há questões carregadas
  console.log(
    "Questões disponíveis:",
    window.__allQuestoesForQuiz ? window.__allQuestoesForQuiz.length : 0
  );

  // Verificar bancas disponíveis
  if (window.__allQuestoesForQuiz) {
    const bancas = [
      ...new Set(
        window.__allQuestoesForQuiz.map((q) => q.banca).filter(Boolean)
      ),
    ];
    console.log("Bancas disponíveis:", bancas);
  }
}

// Chame esta função após carregar as questões
// Adicione esta linha no final da função loadQuestoes, após updateQuizFilters
setTimeout(checkQuizFilters, 1000);

// Configurar event listeners

// Lógica de Importação JSON
async function handleJsonImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.type !== "application/json") {
    showMessage("Por favor, selecione um arquivo JSON válido.", "error");
    return;
  }

  try {
    const fileContent = await readFileAsText(file);
    const questoes = JSON.parse(fileContent);

    if (!Array.isArray(questoes)) {
      showMessage("O arquivo JSON deve conter uma lista (array) de questões.", "error");
      return;
    }

    showMessage(`Importando ${questoes.length} questões...`, "info");
    
    const result = await apiCall("/questoes/import", {
      method: "POST",
      body: JSON.stringify(questoes),
    });

    if (result.erros && result.erros.length > 0) {
        showMessage(
            `${result.message} Erros: ${result.erros.join('; ')}`,
            "warning",
            10000
        );
    } else {
        showMessage(result.message || "Questões importadas com sucesso!", "success");
    }

    // Recarrega a lista de questões após a importação
    loadQuestoes();

  } catch (error) {
    console.error("Erro ao importar JSON:", error);
    showMessage("Erro ao processar o arquivo JSON ou ao enviar para o servidor.", "error");
  } finally {
    // Limpa o input para permitir o upload do mesmo arquivo novamente
    event.target.value = '';
  }
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
}
function setupEventListeners() {
  // Botão Nova Questão
  const btnRecarregarQuiz = document.getElementById("btn-recarregar-quiz");
  if (btnRecarregarQuiz)
    btnRecarregarQuiz.addEventListener("click", () => {
      location.reload();
    });

  const btnNova = document.getElementById("btn-nova-questao");
  if (btnNova)
    btnNova.addEventListener("click", () => {
      questaoEditando = null;
      openModalQuestao();
    });

  // Botão Importar JSON
  const btnImportar = document.getElementById("btn-importar-questoes");
  const fileInput = document.getElementById("file-import-json");

  if (btnImportar && fileInput) {
    btnImportar.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", handleJsonImport);
  }

  // Fechar modal
  const modalClose = document.getElementById("modal-close");
  if (modalClose) modalClose.addEventListener("click", closeModalQuestao);
  const btnCancelar = document.getElementById("btn-cancelar");
  if (btnCancelar) btnCancelar.addEventListener("click", closeModalQuestao);

  // Formulário
  if (formQuestao) formQuestao.addEventListener("submit", handleFormSubmit);

  // Tipo de questão
  const tipoSelect = document.getElementById("tipo");
  if (tipoSelect) tipoSelect.addEventListener("change", handleTipoChange);

  // Adicionar opção
  const btnAdicionarOpcao = document.getElementById("btn-adicionar-opcao");
  if (btnAdicionarOpcao) btnAdicionarOpcao.addEventListener("click", addOpcao);

  // Quiz - iniciar / próxima
  const btnIniciarQuiz = document.getElementById("btn-iniciar-quiz");
  if (btnIniciarQuiz) btnIniciarQuiz.addEventListener("click", startQuiz);
  const btnProxima = document.getElementById("btn-proxima-questao");
  if (btnProxima) btnProxima.addEventListener("click", nextQuestion);

  // Dashboard
  const btnAtualizar = document.getElementById("btn-atualizar-dashboard");
  if (btnAtualizar) btnAtualizar.addEventListener("click", loadDashboard);

  // Modal confirmacao exclusao
  const btnCancelarExclusao = document.getElementById("btn-cancelar-exclusao");
  if (btnCancelarExclusao)
    btnCancelarExclusao.addEventListener("click", closeModalConfirmacao);
  const btnConfirmarExclusao = document.getElementById(
    "btn-confirmar-exclusao"
  );
  if (btnConfirmarExclusao)
    btnConfirmarExclusao.addEventListener("click", confirmarExclusao);

  // Filtros CRUD
  const filtroMateria = document.getElementById("filtro-materia");
  if (filtroMateria) filtroMateria.addEventListener("change", applyFilters);
  const filtroAssunto = document.getElementById("filtro-assunto");
  if (filtroAssunto) filtroAssunto.addEventListener("change", applyFilters);
  const filtroDificuldade = document.getElementById("filtro-dificuldade");
  if (filtroDificuldade)
    filtroDificuldade.addEventListener("change", applyFilters);
  const filtroBanca = document.getElementById("filtro-banca"); // NOVO
  if (filtroBanca) filtroBanca.addEventListener("change", applyFilters); // NOVO

  // Fechar modais clicando fora
  if (modalQuestao)
    modalQuestao.addEventListener("click", (e) => {
      if (e.target === modalQuestao) closeModalQuestao();
    });
  if (modalConfirmacao)
    modalConfirmacao.addEventListener("click", (e) => {
      if (e.target === modalConfirmacao) closeModalConfirmacao();
    });

  // Filtrar assuntos por matéria no modal
  const materiaInput = document.getElementById("materia");
  if (materiaInput) {
    materiaInput.addEventListener("input", updateAssuntosForMateria);
  }
}

// Navegação entre seções
function showSection(sectionId) {
  if (!sections) return;
  sections.forEach((section) => section.classList.remove("active"));
  const el = document.getElementById(sectionId);
  if (el) el.classList.add("active");
}

// API helper (monta opções do fetch com segurança)
async function apiCall(endpoint, options = {}) {
  try {
    const url = `${API_BASE_URL}${endpoint}`;
    const fetchOptions = {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    };
    if (options.body) fetchOptions.body = options.body;
    const response = await fetch(url, fetchOptions);
    if (!response.ok) {
      const text = await response.text().catch(() => null);
      throw new Error(
        `HTTP ${response.status} - ${text || response.statusText}`
      );
    }
    // Algumas rotas podem retornar vazio (204) — tenta json com fallback
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      return await response.json();
    }
    return null;
  } catch (error) {
    console.error("API Error:", error);
    showMessage("Erro na comunicação com o servidor", "error");
    throw error;
  }
}

// Carregar questões
async function loadQuestoes() {
  try {
    showLoading(questoesGrid);
    const questoes = await apiCall("/questoes");
    // garante que seja array
    const arr = Array.isArray(questoes) ? questoes : [];
    renderQuestoes(arr);
    updateFilters(arr);
    updateQuizFilters(arr);
  } catch (error) {
    if (questoesGrid)
      questoesGrid.innerHTML =
        '<div class="message error">Erro ao carregar questões</div>';
  }
}

// Renderizar lista de questões (CRUD)
function renderQuestoes(questoes) {
  if (!questoesGrid) return;
  if (!Array.isArray(questoes) || questoes.length === 0) {
    questoesGrid.innerHTML = `
      <div style="text-align:center; padding:2rem;">
        <i class="fas fa-question-circle" style="font-size:3rem; color:var(--text-secondary);"></i>
        <p style="color:var(--text-secondary); font-size:1.125rem;">Nenhuma questão encontrada</p>
        <p style="color:var(--text-secondary); margin-top:0.5rem;">Clique em "Nova Questão" para começar</p>
        <span class="meta-tag"><i class="fas fa-building"></i> ${questao.banca}</span>
      </div>
    `;
    return;
  }

  questoesGrid.innerHTML = questoes
    .map((questao) => {
      return `
        <div class="questao-card" data-id="${questao.id}">
          <div class="questao-header">
            <span class="questao-tipo ${questao.tipo.replace(
              "_",
              "-"
            )}">${formatTipo(questao.tipo)}</span>
            <div class="questao-actions">
              <button class="btn-icon edit" onclick="editQuestao(${
                questao.id
              })" title="Editar"><i class="fas fa-edit"></i></button>
              <button class="btn-icon delete" onclick="deleteQuestao(${
                questao.id
              })" title="Excluir"><i class="fas fa-trash"></i></button>
            </div>
          </div>
          <div class="questao-enunciado">${questao.enunciado}</div>
          <div class="questao-meta">
            ${
              questao.materia
                ? `<span class="meta-tag"><i class="fas fa-book"></i> ${questao.materia}</span>`
                : ""
            }
            ${
              questao.assunto
                ? `<span class="meta-tag"><i class="fas fa-tag"></i> ${questao.assunto}</span>`
                : ""
            }
            ${
              questao.dificuldade
                ? `<span class="meta-tag"><i class="fas fa-signal"></i> ${formatDificuldade(
                    questao.dificuldade
                  )}</span>`
                : ""
            }
          </div>
          ${
            questao.opcoes && questao.opcoes.length > 0
              ? `<div class="questao-opcoes">
                  ${questao.opcoes
                    .map(
                      (opcao) => `<div class="opcao-item ${
                        opcao.correta ? "correta" : ""
                      }">
                    ${
                      opcao.correta
                        ? '<i class="fas fa-check"></i>'
                        : '<i class="fas fa-circle"></i>'
                    }
                    ${opcao.texto}
                  </div>`
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

// Atualizar filtros da aba Gerenciar
function updateFilters(questoes) {
  // Armazenar questões globalmente para uso na filtragem de assuntos
  window.__allQuestoes = questoes || [];

  const materias = [...new Set(questoes.map((q) => q.materia).filter(Boolean))];
  const assuntos = [...new Set(questoes.map((q) => q.assunto).filter(Boolean))];
  const bancas = [...new Set(questoes.map((q) => q.banca).filter(Boolean))];

  // selects da aba Gerenciar
  const filtroMateria = document.getElementById("filtro-materia");
  const filtroAssunto = document.getElementById("filtro-assunto");
  const filtroBanca = document.getElementById("filtro-banca");

  if (filtroMateria) {
    filtroMateria.innerHTML = '<option value="">Todas as Matérias</option>';
    materias.forEach(
      (m) => (filtroMateria.innerHTML += `<option value="${m}">${m}</option>`)
    );
  }

  if (filtroAssunto) {
    filtroAssunto.innerHTML = '<option value="">Todos os Assuntos</option>';
    assuntos.forEach(
      (a) => (filtroAssunto.innerHTML += `<option value="${a}">${a}</option>`)
    );
  }
  if (filtroBanca) {
    filtroBanca.innerHTML = '<option value="">Todas as Bancas</option>';
    bancas.forEach(
      (b) => (filtroBanca.innerHTML += `<option value="${b}">${b}</option>`)
    );
  }

  // datalist para o modal (nova questão)
  const listaMaterias = document.getElementById("materias-list");
  const listaAssuntos = document.getElementById("assuntos-list");
  const listaBancas = document.getElementById("bancas-list");

  if (listaBancas) {
    listaBancas.innerHTML = "";
    bancas.forEach((b) => (listaBancas.innerHTML += `<option value="${b}">`));
  }

  if (listaMaterias) {
    listaMaterias.innerHTML = "";
    materias.forEach(
      (m) => (listaMaterias.innerHTML += `<option value="${m}">`)
    );
  }

  if (listaAssuntos) {
    listaAssuntos.innerHTML = "";
    assuntos.forEach(
      (a) => (listaAssuntos.innerHTML += `<option value="${a}">`)
    );
  }
}

// Função para atualizar assuntos baseado na matéria selecionada no modal
function updateAssuntosForMateria() {
  const materiaInput = document.getElementById("materia");
  const listaAssuntos = document.getElementById("assuntos-list");

  if (!materiaInput || !listaAssuntos || !window.__allQuestoes) return;

  const materiaSelecionada = materiaInput.value.trim();

  if (!materiaSelecionada) {
    // Se não há matéria selecionada, mostrar todos os assuntos
    const todosAssuntos = [
      ...new Set(window.__allQuestoes.map((q) => q.assunto).filter(Boolean)),
    ];
    listaAssuntos.innerHTML = "";
    todosAssuntos.forEach(
      (a) => (listaAssuntos.innerHTML += `<option value="${a}">`)
    );
  } else {
    // Filtrar assuntos pela matéria selecionada
    const assuntosFiltrados = [
      ...new Set(
        window.__allQuestoes
          .filter((q) => q.materia === materiaSelecionada)
          .map((q) => q.assunto)
          .filter(Boolean)
      ),
    ];

    listaAssuntos.innerHTML = "";
    assuntosFiltrados.forEach(
      (a) => (listaAssuntos.innerHTML += `<option value="${a}">`)
    );
  }
}

// Atualizar filtros do quiz (preenche selects da seção Responder)
// guarda questões em window.__allQuestoesForQuiz para uso posterior
function updateQuizFilters(questoes) {
  const filtroMateria = document.getElementById("quiz-filtro-materia");
  const filtroAssunto = document.getElementById("quiz-filtro-assunto");
  const filtroBanca = document.getElementById("quiz-filtro-banca");

  if (!filtroMateria || !filtroAssunto || !filtroBanca) {
    console.log("Elementos de filtro não encontrados:", {
      materia: !!filtroMateria,
      assunto: !!filtroAssunto,
      banca: !!filtroBanca,
    });
    return;
  }

  window.__allQuestoesForQuiz = questoes || [];

  const materias = [
    ...new Set((questoes || []).map((q) => q.materia).filter(Boolean)),
  ];
  const assuntos = [
    ...new Set((questoes || []).map((q) => q.assunto).filter(Boolean)),
  ];
  const bancas = [
    ...new Set((questoes || []).map((q) => q.banca).filter(Boolean)),
  ];

  // Preencher filtros
  filtroMateria.innerHTML = '<option value="">Todas as Matérias</option>';
  filtroAssunto.innerHTML = '<option value="">Todos os Assuntos</option>';
  filtroBanca.innerHTML = '<option value="">Todas as Bancas</option>';

  materias.forEach((m) => {
    filtroMateria.innerHTML += `<option value="${m}">${m}</option>`;
  });
  assuntos.forEach((a) => {
    filtroAssunto.innerHTML += `<option value="${a}">${a}</option>`;
  });
  bancas.forEach((b) => {
    filtroBanca.innerHTML += `<option value="${b}">${b}</option>`;
  });

  // Configurar dependência entre filtros apenas uma vez
  if (!window.__quizFiltersInitialized) {
    const updateDependentFilters = () => {
      const materiaSelecionada = filtroMateria.value;
      const bancaSelecionada = filtroBanca.value;

      // Filtrar questões baseadas nos filtros atuais
      let filteredQuestoes = window.__allQuestoesForQuiz || [];

      if (materiaSelecionada) {
        filteredQuestoes = filteredQuestoes.filter(
          (q) => q.materia === materiaSelecionada
        );
      }
      if (bancaSelecionada) {
        filteredQuestoes = filteredQuestoes.filter(
          (q) => q.banca === bancaSelecionada
        );
      }

      // Atualizar assuntos baseado nas questões filtradas
      const assuntosFiltrados = [
        ...new Set(filteredQuestoes.map((q) => q.assunto).filter(Boolean)),
      ];
      filtroAssunto.innerHTML = '<option value="">Todos os Assuntos</option>';
      assuntosFiltrados.forEach((a) => {
        filtroAssunto.innerHTML += `<option value="${a}">${a}</option>`;
      });

      // Atualizar bancas baseado nas questões filtradas
      const bancasFiltradas = [
        ...new Set(filteredQuestoes.map((q) => q.banca).filter(Boolean)),
      ];
      filtroBanca.innerHTML = '<option value="">Todas as Bancas</option>';
      bancasFiltradas.forEach((b) => {
        filtroBanca.innerHTML += `<option value="${b}">${b}</option>`;
      });

      // Restaurar seleções anteriores (se ainda existirem nas opções filtradas)
      if (bancaSelecionada && bancasFiltradas.includes(bancaSelecionada)) {
        filtroBanca.value = bancaSelecionada;
      }
      if (
        filtroAssunto.value &&
        assuntosFiltrados.includes(filtroAssunto.value)
      ) {
        // Manter o assunto selecionado se ainda estiver disponível
      } else {
        filtroAssunto.value = "";
      }
    };

    filtroMateria.addEventListener("change", updateDependentFilters);
    filtroBanca.addEventListener("change", updateDependentFilters);

    window.__quizFiltersInitialized = true;
  }
}

// Aplicar filtros na aba Gerenciar (faz fetch + filtra client-side)
async function applyFilters() {
  try {
    showLoading(questoesGrid);

    // Construir parâmetros de filtro
    const params = new URLSearchParams();
    const filtroMateria = document.getElementById("filtro-materia")?.value;
    const filtroAssunto = document.getElementById("filtro-assunto")?.value;
    const filtroDificuldade =
      document.getElementById("filtro-dificuldade")?.value;
    const filtroBanca = document.getElementById("filtro-banca")?.value;

    if (filtroMateria) params.append("materia", filtroMateria);
    if (filtroAssunto) params.append("assunto", filtroAssunto);
    if (filtroDificuldade) params.append("dificuldade", filtroDificuldade);
    if (filtroBanca) params.append("banca", filtroBanca);

    // Fazer chamada API com filtros
    const queryString = params.toString();
    const url = `/questoes${queryString ? `?${queryString}` : ""}`;
    const questoes = await apiCall(url);

    renderQuestoes(questoes);
  } catch (error) {
    console.error("Erro ao aplicar filtros:", error);
    if (questoesGrid)
      questoesGrid.innerHTML =
        '<div class="message error">Erro ao carregar questões</div>';
  }
}

/* ------------------- CRUD Questões ------------------- */

// Abrir modal (nova ou editar)
function openModalQuestao(questao = null) {
  const modalTitle = document.getElementById("modal-title");
  const enunciadoDiv = document.getElementById("enunciado");

  if (questao) {
    modalTitle.textContent = "Editar Questão";
    populateForm(questao);
  } else {
    modalTitle.textContent = "Nova Questão";
    if (formQuestao) formQuestao.reset();
    if (enunciadoDiv) enunciadoDiv.innerHTML = "";
    clearOpcoes();
    hideOpcoesContainers();
  }

  if (modalQuestao) modalQuestao.classList.add("active");
}

function closeModalQuestao() {
  if (modalQuestao) modalQuestao.classList.remove("active");
  if (formQuestao) formQuestao.reset();
  const enunciadoDiv = document.getElementById("enunciado");
  if (enunciadoDiv) enunciadoDiv.innerHTML = "";
  clearOpcoes();
  questaoEditando = null;
}

// Preencher formulário para edição
function populateForm(questao) {
  const enunciadoDiv = document.getElementById("enunciado");
  if (enunciadoDiv) enunciadoDiv.innerHTML = questao.enunciado || "";

  document.getElementById("tipo").value = questao.tipo || "";
  document.getElementById("materia").value = questao.materia || "";
  document.getElementById("assunto").value = questao.assunto || "";
  document.getElementById("dificuldade").value = questao.dificuldade || "";
  document.getElementById("banca").value = questao.banca || "";

  handleTipoChange();

  if (questao.tipo === "multipla_escolha") {
    clearOpcoes();
    (questao.opcoes || []).forEach((opcao) => {
      addOpcao(opcao.texto, opcao.correta);
    });
  } else if (questao.tipo === "certo_errado") {
    const opcaoCorreta = (questao.opcoes || []).find((o) => o.correta);
    if (opcaoCorreta) {
      const radio = document.querySelector(
        `input[name="resposta_correta"][value="${opcaoCorreta.texto}"]`
      );
      if (radio) radio.checked = true;
    }
  }
}

// Manipular mudança de tipo de questão
function handleTipoChange() {
  const tipo = document.getElementById("tipo")?.value;
  const opcoesContainer = document.getElementById("opcoes-container");
  const certoErradoContainer = document.getElementById(
    "certo-errado-container"
  );

  // Esconde ambos antes
  hideOpcoesContainers();

  // Remove atributo "required" de todos os inputs de opções (para não atrapalhar quando não é múltipla escolha)
  document
    .querySelectorAll(".opcao-input")
    .forEach((input) => input.removeAttribute("required"));

  if (tipo === "multipla_escolha") {
    if (opcoesContainer) opcoesContainer.style.display = "block";

    // Garante ao menos 2 opções
    const opcoesList = document.getElementById("opcoes-list");
    if (opcoesList && opcoesList.children.length === 0) {
      addOpcao();
      addOpcao();
    }

    // Recoloca o required só agora
    document
      .querySelectorAll(".opcao-input")
      .forEach((input) => input.setAttribute("required", "required"));
  } else if (tipo === "certo_errado") {
    if (certoErradoContainer) certoErradoContainer.style.display = "block";
  }
}

function hideOpcoesContainers() {
  const opcoesContainer = document.getElementById("opcoes-container");
  const certoErradoContainer = document.getElementById(
    "certo-errado-container"
  );
  if (opcoesContainer) opcoesContainer.style.display = "none";
  if (certoErradoContainer) certoErradoContainer.style.display = "none";
}

// Gerenciar opções
function addOpcao(texto = "", correta = false) {
  const opcoesList = document.getElementById("opcoes-list");
  if (!opcoesList) return;

  const opcaoIndex = opcoesList.children.length;
  const opcaoDiv = document.createElement("div");
  opcaoDiv.className = "opcao-input-group";
  opcaoDiv.innerHTML = `
    <input type="text" class="opcao-input" placeholder="Digite a opção..." value="${texto}" required>
    <div class="opcao-checkbox">
      <input type="checkbox" id="correta-${opcaoIndex}" ${
    correta ? "checked" : ""
  }>
      <label for="correta-${opcaoIndex}">Correta</label>
    </div>
    <button type="button" class="btn-remove-opcao" onclick="removeOpcao(this)">
      <i class="fas fa-times"></i>
    </button>
  `;
  opcoesList.appendChild(opcaoDiv);
}

function removeOpcao(button) {
  const opcoesList = document.getElementById("opcoes-list");
  if (!opcoesList) return;
  if (opcoesList.children.length > 2) {
    button.parentElement.remove();
  } else {
    showMessage("Deve haver pelo menos 2 opções", "error");
  }
}

function clearOpcoes() {
  const opcoesList = document.getElementById("opcoes-list");
  if (opcoesList) opcoesList.innerHTML = "";
}

// Submissão do formulário (criar/editar)
async function handleFormSubmit(e) {
  e.preventDefault();
  const enunciadoHTML = document.getElementById("enunciado")?.innerHTML || "";
  const formData = new FormData(formQuestao);
  const data = {
    enunciado: enunciadoHTML,
    tipo: formData.get("tipo"),
    materia: formData.get("materia") || null,
    assunto: formData.get("assunto") || null,
    dificuldade: formData.get("dificuldade") || null,
    banca: formData.get("banca") || null,
  };

  if (data.tipo === "multipla_escolha") {
    const opcoes = [];
    const opcoesList = document.getElementById("opcoes-list");
    if (!opcoesList) {
      showMessage("Lista de opções não encontrada", "error");
      return;
    }
    for (let i = 0; i < opcoesList.children.length; i++) {
      const opcaoGroup = opcoesList.children[i];
      const texto = opcaoGroup.querySelector(".opcao-input").value;
      const correta = opcaoGroup.querySelector(
        'input[type="checkbox"]'
      ).checked;
      if (texto.trim()) opcoes.push({ texto: texto.trim(), correta });
    }

    if (opcoes.length < 2) {
      showMessage("Deve haver pelo menos 2 opções", "error");
      return;
    }
    if (!opcoes.some((o) => o.correta)) {
      showMessage("Deve haver pelo menos uma opção correta", "error");
      return;
    }
    data.opcoes = opcoes;
  } else if (data.tipo === "certo_errado") {
    const respostaCorreta = formData.get("resposta_correta");
    if (!respostaCorreta) {
      showMessage("Selecione a resposta correta", "error");
      return;
    }
    data.resposta_correta = respostaCorreta;
  }

  try {
    if (questaoEditando && questaoEditando.id) {
      await apiCall(`/questoes/${questaoEditando.id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
      showMessage("Questão atualizada com sucesso!", "success");
    } else {
      await apiCall("/questoes", {
        method: "POST",
        body: JSON.stringify(data),
      });
      showMessage("Questão criada com sucesso!", "success");
    }
    closeModalQuestao();
    await loadQuestoes();
  } catch (error) {
    showMessage("Erro ao salvar questão", "error");
  }
}

// Editar questão
async function editQuestao(id) {
  try {
    const questao = await apiCall(`/questoes/${id}`);
    if (!questao) {
      showMessage("Não foi possível carregar a questão", "error");
      return;
    }
    questaoEditando = questao;
    openModalQuestao(questao);
  } catch (error) {
    showMessage("Erro ao carregar questão para edição", "error");
  }
}

// Excluir questão (abre modal)
let questaoParaExcluir = null;
function deleteQuestao(id) {
  questaoParaExcluir = id;
  if (modalConfirmacao) modalConfirmacao.classList.add("active");
}
function closeModalConfirmacao() {
  if (modalConfirmacao) modalConfirmacao.classList.remove("active");
  questaoParaExcluir = null;
}
async function confirmarExclusao() {
  if (!questaoParaExcluir) return;
  try {
    await apiCall(`/questoes/${questaoParaExcluir}`, { method: "DELETE" });
    showMessage("Questão excluída com sucesso!", "success");
    closeModalConfirmacao();
    await loadQuestoes();
  } catch (error) {
    showMessage("Erro ao excluir questão", "error");
  }
}

/* ------------------- QUIZ ------------------- */

// Iniciar quiz (aplica filtros do quiz client-side)
async function startQuiz() {
  try {
    // Construir parâmetros de filtro para o quiz
    const params = new URLSearchParams();
    const materia = document.getElementById("quiz-filtro-materia")?.value;
    const assunto = document.getElementById("quiz-filtro-assunto")?.value;
    const banca = document.getElementById("quiz-filtro-banca")?.value;

    console.log("Filtros selecionados:", { materia, assunto, banca }); // Debug

    // Adicionar filtros à URL
    if (materia) params.append("materia", materia);
    if (assunto) params.append("assunto", assunto);
    if (banca) params.append("banca", banca);

    // Fazer chamada API com filtros
    const queryString = params.toString();
    const url = `/questoes${queryString ? `?${queryString}` : ""}`;
    console.log("Buscando questões com URL:", url); // Debug

    const questoes = await apiCall(url);
    const arr = Array.isArray(questoes) ? questoes : [];

    console.log("Questões encontradas:", arr.length); // Debug

    if (arr.length === 0) {
      showMessage("Não há questões para os filtros selecionados", "info");
      return;
    }

    quizQuestions = shuffleArray([...arr]);
    currentQuestionIndex = 0;

    // Esconder botão iniciar e mostrar botão próxima
    const btnIniciar = document.getElementById("btn-iniciar-quiz");
    const btnProxima = document.getElementById("btn-proxima-questao");

    if (btnIniciar) btnIniciar.style.display = "none";
    if (btnProxima) btnProxima.style.display = "inline-flex";

    showQuizQuestion();
  } catch (error) {
    console.error("Erro ao iniciar quiz:", error);
    showMessage("Erro ao iniciar quiz: " + error.message, "error");
  }
}

function showQuizQuestion() {
  const container = document.getElementById("quiz-container");
  const question = quizQuestions[currentQuestionIndex];

  if (!question) {
    endQuiz();
    return;
  }

  // Monta HTML das opções
  container.innerHTML = `
    <div class="quiz-question">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <span style="color:var(--text-secondary);">Questão ${
          currentQuestionIndex + 1
        } de ${quizQuestions.length}</span>
        <span class="questao-tipo ${question.tipo.replace(
          "_",
          "-"
        )}">${formatTipo(question.tipo)}</span>
      </div>
      ${question.enunciado}
      <div class="quiz-options">
        ${(question.opcoes || [])
          .map(
            (opcao) => `
          <div class="quiz-option" data-opcao-id="${opcao.id}">${opcao.texto}</div>
        `
          )
          .join("")}
      </div>
    </div>
  `;

  // Adiciona listeners nas opções (mais seguro que onclick inline)
  const optionEls = container.querySelectorAll(".quiz-option");
  optionEls.forEach((optEl) => {
    optEl.addEventListener("click", () => {
      const opcaoId = parseInt(optEl.dataset.opcaoId);
      selectQuizOption(optEl, opcaoId);
    });
  });
}

function selectQuizOption(element, opcaoId) {
  // Remove seleção anterior
  document
    .querySelectorAll(".quiz-option")
    .forEach((opt) => opt.classList.remove("selected"));

  // Adiciona seleção atual
  element.classList.add("selected");

  // Envia resposta
  submitQuizAnswer(opcaoId);
}

async function submitQuizAnswer(opcaoId) {
  const question = quizQuestions[currentQuestionIndex];
  if (!question) return;

  try {
    let requestData = {};
    if (question.tipo === "multipla_escolha") {
      requestData = { opcao_id: opcaoId };
    } else if (question.tipo === "certo_errado") {
      const opcaoSelecionada = (question.opcoes || []).find(
        (o) => o.id === opcaoId
      );
      requestData = {
        resposta_certo_errado: opcaoSelecionada ? opcaoSelecionada.texto : null,
      };
    }

    const result = await apiCall(`/responder/${question.id}`, {
      method: "POST",
      body: JSON.stringify(requestData),
    });

    showQuizResult(result?.acertou ?? false, opcaoId);
  } catch (error) {
    showMessage("Erro ao submeter resposta", "error");
  }
}

function showQuizResult(acertou, opcaoSelecionadaId) {
  const question = quizQuestions[currentQuestionIndex];
  const options = document.querySelectorAll(".quiz-option");

  options.forEach((option) => {
    const opcaoId = parseInt(option.dataset.opcaoId);
    const opcao = (question.opcoes || []).find((o) => o.id === opcaoId);

    if (opcao && opcao.correta) {
      option.classList.add("correct");
    } else if (opcaoId === opcaoSelecionadaId && !acertou) {
      option.classList.add("incorrect");
    }

    // Desabilitar cliques
    option.style.cursor = "default";
    option.replaceWith(option.cloneNode(true)); // remove listeners para garantir
  });

  // Mensagem de resultado (apendamos)
  const questionContainer = document.querySelector(".quiz-question");
  if (!questionContainer) return;

  const resultMessage = document.createElement("div");
  resultMessage.className = `message ${acertou ? "success" : "error"}`;
  resultMessage.style.marginTop = "1rem";
  resultMessage.textContent = acertou
    ? "Resposta correta!"
    : "Resposta incorreta!";
  questionContainer.appendChild(resultMessage);
}

function nextQuestion() {
  currentQuestionIndex++;
  if (currentQuestionIndex < quizQuestions.length) {
    showQuizQuestion();
  } else {
    endQuiz();
  }
}

function endQuiz() {
  const container = document.getElementById("quiz-container");
  container.innerHTML = `
    <div class="quiz-placeholder">
      <i class="fas fa-trophy" style="color: var(--success-color);"></i>
      <p>Quiz finalizado!</p>
      <p style="margin-top: 0.5rem; color: var(--text-secondary);">Confira suas estatísticas no Dashboard</p>
    </div>
  `;
  document
    .getElementById("btn-iniciar-quiz")
    ?.style.setProperty("display", "inline-flex", "important");
  if (document.getElementById("btn-proxima-questao"))
    document.getElementById("btn-proxima-questao").style.display = "none";
}

/* ------------------- DASHBOARD ------------------- */

async function loadDashboard() {
  try {
    const dashboardGrid = document.getElementById("dashboard-grid");
    showLoading(dashboardGrid);

    const data = await apiCall("/dashboard");
    renderDashboard(data || {});
  } catch (error) {
    const dashboardGrid = document.getElementById("dashboard-grid");
    if (dashboardGrid)
      dashboardGrid.innerHTML =
        '<div class="message error">Erro ao carregar dashboard</div>';
  }
}

function renderDashboard(data) {
  const dashboardGrid = document.getElementById("dashboard-grid");
  if (!dashboardGrid) return;

  const statsPorCategoria = data.stats_por_categoria || {
    materia: [],
    assunto: [],
    dificuldade: [],
    banca: [],
  };

  dashboardGrid.innerHTML = `
    <div class="dashboard-card">
      <h3><i class="fas fa-chart-pie"></i> Estatísticas Gerais</h3>
      <div class="stat-item"><span class="stat-label">Total de Questões</span><span class="stat-value">${
        data.total_questoes || 0
      }</span></div>
      <div class="stat-item"><span class="stat-label">Total de Respostas</span><span class="stat-value">${
        data.total_respostas || 0
      }</span></div>
      <div class="stat-item"><span class="stat-label">Acertos</span><div><span class="stat-value">${
        data.total_acertos || 0
      }</span><span class="stat-percentage success">${(
    data.percentual_acertos || 0
  ).toFixed(1)}%</span></div></div>
      <div class="stat-item"><span class="stat-label">Erros</span><div><span class="stat-value">${
        data.total_erros || 0
      }</span><span class="stat-percentage danger">${(
    data.percentual_erros || 0
  ).toFixed(1)}%</span></div></div>
    </div>

    <div class="dashboard-card">
      <h3><i class="fas fa-book"></i> Por Matéria</h3>
      ${
        statsPorCategoria.materia && statsPorCategoria.materia.length > 0
          ? statsPorCategoria.materia
              .map(
                (stat) => `
        <div class="stat-item">
          <span class="stat-label">${stat.nome}</span>
          <div><span class="stat-value">${stat.acertos}/${
                  stat.total_respostas
                }</span>
          <span class="stat-percentage ${
            stat.percentual_acertos >= 70 ? "success" : "danger"
          }">${stat.percentual_acertos.toFixed(1)}%</span></div>
        </div>
      `
              )
              .join("")
          : '<p style="color: var(--text-secondary); text-align:center; padding:1rem;">Nenhum dado disponível</p>'
      }
    </div>

    <div class="dashboard-card">
      <h3><i class="fas fa-tag"></i> Por Assunto</h3>
      ${
        statsPorCategoria.assunto && statsPorCategoria.assunto.length > 0
          ? statsPorCategoria.assunto
              .map(
                (stat) => `
        <div class="stat-item">
          <span class="stat-label">${stat.nome}</span>
          <div><span class="stat-value">${stat.acertos}/${
                  stat.total_respostas
                }</span>
          <span class="stat-percentage ${
            stat.percentual_acertos >= 70 ? "success" : "danger"
          }">${stat.percentual_acertos.toFixed(1)}%</span></div>
        </div>
      `
              )
              .join("")
          : '<p style="color: var(--text-secondary); text-align:center; padding:1rem;">Nenhum dado disponível</p>'
      }
    </div>

    <div class="dashboard-card">
      <h3><i class="fas fa-signal"></i> Por Dificuldade</h3>
      ${
        statsPorCategoria.dificuldade &&
        statsPorCategoria.dificuldade.length > 0
          ? statsPorCategoria.dificuldade
              .map(
                (stat) => `
        <div class="stat-item">
          <span class="stat-label">${formatDificuldade(stat.nome)}</span>
          <div><span class="stat-value">${stat.acertos}/${
                  stat.total_respostas
                }</span>
          <span class="stat-percentage ${
            stat.percentual_acertos >= 70 ? "success" : "danger"
          }">${stat.percentual_acertos.toFixed(1)}%</span></div>
        </div>
      `
              )
              .join("")
          : '<p style="color: var(--text-secondary); text-align:center; padding:1rem;">Nenhum dado disponível</p>'
      }
    </div>

    <!-- NOVO CARD PARA BANCA -->
    <div class="dashboard-card">
      <h3><i class="fas fa-building"></i> Por Banca</h3>
      ${
        statsPorCategoria.banca && statsPorCategoria.banca.length > 0
          ? statsPorCategoria.banca
              .map(
                (stat) => `
        <div class="stat-item">
          <span class="stat-label">${stat.nome}</span>
          <div><span class="stat-value">${stat.acertos}/${
                  stat.total_respostas
                }</span>
          <span class="stat-percentage ${
            stat.percentual_acertos >= 70 ? "success" : "danger"
          }">${stat.percentual_acertos.toFixed(1)}%</span></div>
        </div>
      `
              )
              .join("")
          : '<p style="color: var(--text-secondary); text-align:center; padding:1rem;">Nenhum dado disponível</p>'
      }
    </div>
  `;
}

/* ------------------- UTIL ------------------- */

function formatTipo(tipo) {
  const tipos = {
    multipla_escolha: "Múltipla Escolha",
    certo_errado: "Certo ou Errado",
  };
  return tipos[tipo] || tipo;
}

function formatDificuldade(dificuldade) {
  const dificuldades = { facil: "Fácil", media: "Média", dificil: "Difícil" };
  return dificuldades[dificuldade] || dificuldade;
}

function shuffleArray(array) {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}

function showLoading(container) {
  if (!container) return;
  container.innerHTML = '<div class="loading">Carregando...</div>';
}

function showMessage(message, type = "info") {
  // Remove mensagens existentes
  const existingMessages = document.querySelectorAll(".message");
  existingMessages.forEach((msg) => msg.remove());

  // Cria nova mensagem
  const messageDiv = document.createElement("div");
  messageDiv.className = `message ${type}`;
  messageDiv.textContent = message;

  // Adiciona no topo da main
  const main = document.querySelector(".main");
  if (main) main.insertBefore(messageDiv, main.firstChild);

  // Remove após 5 segundos
  setTimeout(() => {
    messageDiv.remove();
  }, 5000);
}
