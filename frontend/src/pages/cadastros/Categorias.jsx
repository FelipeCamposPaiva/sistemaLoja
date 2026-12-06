import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Download,
    Folder,
    FolderOpen,
    Pencil,
    Plus,
    Search,
    Tags,
    Trash2,
    Upload,
    X
} from "lucide-react";

import { capitalizarNome } from "../../constants/mascarasContato";
import ROTAS from "../../constants/rotas";
import {
    baixarModeloCategorias,
    caminhoDa,
    exportarCategoriasCsv,
    filhosDe,
    gravarCategorias,
    importarPlanilhaCategorias,
    lerCategorias,
    novaCategoria
} from "../../constants/categoriasProdutos";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/categorias.css";

const TAMANHOS = [10, 20, 50];
const ATRIBUTOS_COMUNS = ["Cor", "Tamanho", "Material", "Público", "Voltagem", "Modelo", "Capacidade"];
const CAMPOS_EQUIVALENTES = [
    { id: "", nome: "Nenhum" },
    { id: "gtin", nome: "GTIN" },
    { id: "sku", nome: "Código (SKU)" },
    { id: "marca", nome: "Marca" },
    { id: "unidade", nome: "Unidade" },
    { id: "fornecedor", nome: "Fornecedor" },
    { id: "pesoBruto", nome: "Peso Bruto" },
    { id: "pesoLiquido", nome: "Peso Líquido" },
    { id: "alturaEmbalagem", nome: "Altura Embalagem" },
    { id: "larguraEmbalagem", nome: "Largura Embalagem" },
    { id: "comprimentoEmbalagem", nome: "Comprimento Embalagem" }
];
const ATRIBUTO_VAZIO = { nome: "", valor: "", campo: "" };

function atributoPronto(origem) {
    return {
        nome: String(origem?.nome || "").trim(),
        valor: String(origem?.valor || "").trim(),
        campo: String(origem?.campo || "")
    };
}

function idsDaArvore(lista, id) {
    const ids = new Set([String(id)]);
    function walk(pai) {
        filhosDe(lista, pai).forEach((filho) => {
            ids.add(String(filho.id));
            walk(filho.id);
        });
    }
    walk(id);
    return ids;
}

function idsComFilhos(lista, raizId) {
    const ids = new Set();
    function walk(id) {
        const filhos = filhosDe(lista, id);
        if (filhos.length) {
            ids.add(String(id));
            filhos.forEach((filho) => walk(filho.id));
        }
    }
    walk(raizId);
    return ids;
}

function nomeCategoria(valor) {
    return capitalizarNome(String(valor || "").trim());
}

function aoDigitarNome(evento, definir) {
    const campo = evento.target;
    const posicao = campo.selectionStart;
    const formatado = capitalizarNome(campo.value);
    definir(formatado);
    requestAnimationFrame(() => {
        const ponto = Math.min(formatado.length, posicao ?? formatado.length);
        try {
            campo.setSelectionRange(ponto, ponto);
        } catch {
            /* campo pode ter sido recriado */
        }
    });
}

function grupoRaiz(lista, id) {
    const porId = new Map(lista.map((item) => [String(item.id), item]));
    let atual = porId.get(String(id));
    const visto = new Set();
    while (atual?.paiId && !visto.has(atual.id)) {
        visto.add(atual.id);
        atual = porId.get(String(atual.paiId));
    }
    return atual;
}

function ArvoreNo({
    cat,
    profundidade,
    lista,
    abertas,
    editando,
    onToggle,
    onAdd,
    onEdit,
    onRemove,
    onCommit,
    onCancelNome
}) {
    const filhos = filhosDe(lista, cat.id);
    const aberta = abertas.has(String(cat.id));
    return (
        <>
            <div className={`cat-no${filhos.length ? " is-pai" : ""}`} style={{ paddingLeft: 8 + profundidade * 28 }}>
                {filhos.length ? (
                    <button
                        type="button"
                        className="cat-exp"
                        onClick={() => onToggle(cat.id)}
                        aria-label={aberta ? "Recolher" : "Expandir"}
                    >
                        {aberta ? <FolderOpen size={16} /> : <Folder size={16} />}
                    </button>
                ) : null}
                {editando === cat.id ? (
                    <input
                        className="cat-no-input"
                        autoFocus
                        defaultValue={cat.nome}
                        aria-label="Nome da categoria"
                        onChange={(e) => aoDigitarNome(e, (formatado) => {
                            e.target.value = formatado;
                        })}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                onCommit(cat.id, e.currentTarget.value);
                            }
                            if (e.key === "Escape") {
                                e.preventDefault();
                                onCancelNome();
                            }
                        }}
                        onBlur={(e) => onCommit(cat.id, e.currentTarget.value)}
                    />
                ) : (
                    <span className="cat-no-nome">{cat.nome || "Sem nome"}</span>
                )}
                <span className="cat-no-acoes">
                    <button type="button" className={profundidade === 0 ? "is-add is-raiz" : "is-add"} title="Nova subcategoria" onClick={() => onAdd(cat.id)}>
                        <Plus size={15} />
                    </button>
                    <button type="button" title="Editar" onClick={() => onEdit(cat)}>
                        <Pencil size={15} />
                    </button>
                    <button type="button" title="Excluir" onClick={() => onRemove(cat.id)}>
                        <Trash2 size={15} />
                    </button>
                </span>
            </div>
            {aberta
                ? filhos.map((filho) => (
                    <ArvoreNo
                        key={filho.id}
                        cat={filho}
                        profundidade={profundidade + 1}
                        lista={lista}
                        abertas={abertas}
                        editando={editando}
                        onToggle={onToggle}
                        onAdd={onAdd}
                        onEdit={onEdit}
                        onRemove={onRemove}
                        onCommit={onCommit}
                        onCancelNome={onCancelNome}
                    />
                ))
                : null}
        </>
    );
}

export default function Categorias() {
    const navigate = useNavigate();
    const { hash, pathname, search } = useLocation();
    const [params] = useSearchParams();
    const [lista, setLista] = useState(lerCategorias);
    const [busca, setBusca] = useState(() => params.get("q") || "");
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(20);
    const [marcados, setMarcados] = useState([]);
    const [aviso, setAviso] = useState("");
    const [menuIo, setMenuIo] = useState("");
    const arquivoRef = useRef(null);
    const [painelAtributos, setPainelAtributos] = useState(false);
    const [rascunho, setRascunho] = useState(null);
    const [abertas, setAbertas] = useState(() => new Set());
    const [editando, setEditando] = useState("");
    const [nomeAnterior, setNomeAnterior] = useState("");
    const [descGrupo, setDescGrupo] = useState("");
    const [textoCat, setTextoCat] = useState("");
    const [catAtributoId, setCatAtributoId] = useState("");
    const [listaCatAberta, setListaCatAberta] = useState(false);
    const [estender, setEstender] = useState(false);
    const [atributos, setAtributos] = useState([]);
    const [rascunhoAtributo, setRascunhoAtributo] = useState(ATRIBUTO_VAZIO);
    const pularBlur = useRef(false);

    const editId = hash.startsWith("#edit/") ? decodeURIComponent(hash.slice("#edit/".length)) : "";
    const painelGrupo = !editId && hash === "#add";

    useEffect(() => {
        const q = params.get("q");
        if (q) {
            setBusca(q);
        }
    }, [params]);

    useEffect(() => {
        if (!editId) {
            setRascunho(null);
            setEditando("");
            return;
        }
        const atual = lerCategorias();
        setLista(atual);
        setRascunho(atual.map((item) => ({ ...item, atributos: [...(item.atributos || [])] })));
        setAbertas(idsComFilhos(atual, editId));
        setEditando("");
        setAviso("");
    }, [editId]);

    const raizes = useMemo(() => {
        return filhosDe(lista, null).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    }, [lista]);

    const filtradas = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        if (!termo) {
            return raizes;
        }
        return raizes.filter((raiz) => {
            if (raiz.nome.toLowerCase().includes(termo)) {
                return true;
            }
            const ids = idsDaArvore(lista, raiz.id);
            return lista.some((item) => ids.has(String(item.id)) && item.nome.toLowerCase().includes(termo));
        });
    }, [raizes, busca, lista]);

    const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const inicio = (paginaAtual - 1) * porPagina;
    const visiveis = filtradas.slice(inicio, inicio + porPagina);
    const todosVisiveis = visiveis.length > 0 && visiveis.every((item) => marcados.includes(item.id));

    const opcoesCategoria = useMemo(() => {
        return lista
            .map((item) => ({
                id: item.id,
                rotulo: caminhoDa(lista, item.id).join(" › ")
            }))
            .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"));
    }, [lista]);

    const opcoesFiltradas = useMemo(() => {
        const termo = textoCat.trim().toLowerCase();
        if (!termo || (catAtributoId && textoCat === caminhoDa(lista, catAtributoId).join(" › "))) {
            return opcoesCategoria;
        }
        return opcoesCategoria.filter((item) => item.rotulo.toLowerCase().includes(termo));
    }, [opcoesCategoria, textoCat, catAtributoId, lista]);

    const arvore = rascunho || lista;
    const raizEdicao = editId ? arvore.find((item) => String(item.id) === String(editId) && !item.paiId) : null;
    const grupoExiste = editId ? lista.some((item) => String(item.id) === String(editId) && !item.paiId) : false;

    function ir(hashDestino) {
        navigate({ pathname, search, hash: hashDestino || "" });
    }

    function gravar(proxima, msg) {
        const salva = proxima.map((item) => ({ ...item, nome: nomeCategoria(item.nome) }));
        setLista(salva);
        gravarCategorias(salva);
        if (msg) {
            setAviso(msg);
        }
    }

    function excluirMarcados() {
        if (!marcados.length) {
            return;
        }
        const texto = marcados.length === 1
            ? "Excluir esta categoria e as subcategorias dela?"
            : `Excluir ${marcados.length} categorias e as subcategorias delas?`;
        if (!window.confirm(texto)) {
            return;
        }
        const ids = new Set();
        marcados.forEach((id) => idsDaArvore(lista, id).forEach((item) => ids.add(String(item))));
        gravar(lista.filter((item) => !ids.has(String(item.id))));
        setMarcados([]);
    }

    function exportarLista() {
        const raizes = marcados.length
            ? filtradas.filter((item) => marcados.includes(item.id))
            : filtradas;
        const total = exportarCategoriasCsv(lista, raizes);
        setAviso(`${total} categorias exportadas.`);
        setMenuIo("");
    }

    function importarArquivo(arquivo) {
        if (!arquivo) {
            return;
        }
        const leitor = new FileReader();
        leitor.onload = () => {
            const { lista: nova, incluidas } = importarPlanilhaCategorias(String(leitor.result || ""), lista);
            if (!incluidas) {
                setAviso("Nenhuma categoria nova na planilha.");
            } else {
                gravar(nova, `${incluidas} categorias importadas.`);
            }
            setMenuIo("");
        };
        leitor.readAsText(arquivo, "utf-8");
    }

    function toggleMarca(id) {
        setMarcados((atual) => (atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]));
    }

    function togglePagina() {
        if (todosVisiveis) {
            const ids = new Set(visiveis.map((item) => item.id));
            setMarcados((atual) => atual.filter((id) => !ids.has(id)));
            return;
        }
        setMarcados((atual) => [...new Set([...atual, ...visiveis.map((item) => item.id)])]);
    }

    function abrirAtributos() {
        if (hash) {
            navigate({ pathname, search, hash: "" }, { replace: true });
        }
        const unico = marcados.length === 1 ? lista.find((item) => item.id === marcados[0]) : null;
        if (unico) {
            escolherCategoria(unico.id);
        } else {
            setCatAtributoId("");
            setTextoCat("");
            setEstender(false);
            setAtributos([]);
        }
        setRascunhoAtributo(ATRIBUTO_VAZIO);
        setListaCatAberta(false);
        setPainelAtributos(true);
        setAviso("");
    }

    function fecharAtributos() {
        setPainelAtributos(false);
        setListaCatAberta(false);
    }

    function escolherCategoria(id) {
        const item = lista.find((cat) => String(cat.id) === String(id));
        if (!item) {
            return;
        }
        setCatAtributoId(item.id);
        setTextoCat(caminhoDa(lista, item.id).join(" › "));
        setEstender(item.estenderFilhas === true);
        setAtributos((item.atributos || []).map((atributo) => ({ ...atributo })));
        setListaCatAberta(false);
    }

    function limparCategoria() {
        setCatAtributoId("");
        setTextoCat("");
        setEstender(false);
        setAtributos([]);
        setListaCatAberta(true);
    }

    function incluirAtributo(forcarNovo) {
        const pronto = atributoPronto(rascunhoAtributo);
        if (!pronto.nome) {
            if (forcarNovo) {
                setAviso("Informe o nome do atributo.");
            }
            return false;
        }
        setAtributos((atual) => {
            const indice = atual.findIndex((item) => item.nome.toLowerCase() === pronto.nome.toLowerCase());
            if (indice >= 0) {
                return atual.map((item, i) => (i === indice ? pronto : item));
            }
            return [...atual, pronto];
        });
        setRascunhoAtributo(ATRIBUTO_VAZIO);
        setAviso("");
        return true;
    }

    function editarAtributo(indice) {
        const item = atributos[indice];
        if (!item) {
            return;
        }
        const pronto = atributoPronto(rascunhoAtributo);
        setAtributos((atual) => {
            const resto = atual.filter((_, i) => i !== indice);
            if (pronto.nome) {
                resto.push(pronto);
            }
            return resto;
        });
        setRascunhoAtributo({ nome: item.nome || "", valor: item.valor || "", campo: item.campo || "" });
        setAviso("");
    }

    function aplicarAtributos() {
        if (!catAtributoId) {
            setAviso("Selecione a categoria.");
            return;
        }
        const extra = rascunhoAtributo.nome.trim()
            ? [atributoPronto(rascunhoAtributo)]
            : [];
        const itens = [...atributos, ...extra].filter((item) => item.nome);
        const porNome = new Map();
        itens.forEach((item) => porNome.set(item.nome.toLowerCase(), item));
        const finais = [...porNome.values()];
        let proxima = lista.map((item) => (
            String(item.id) === String(catAtributoId)
                ? { ...item, atributos: finais, estenderFilhas: estender }
                : item
        ));
        if (estender) {
            const ids = idsDaArvore(lista, catAtributoId);
            ids.delete(String(catAtributoId));
            proxima = proxima.map((item) => {
                if (!ids.has(String(item.id))) {
                    return item;
                }
                const mapa = new Map((item.atributos || []).map((atributo) => [atributo.nome.toLowerCase(), atributo]));
                finais.forEach((atributo) => mapa.set(atributo.nome.toLowerCase(), atributo));
                return { ...item, atributos: [...mapa.values()] };
            });
        }
        gravar(proxima, "Atributos aplicados.");
        fecharAtributos();
    }

    function salvarGrupo() {
        const nome = nomeCategoria(descGrupo);
        if (!nome) {
            setAviso("Informe a descrição do grupo.");
            return;
        }
        const repetido = raizes.some((item) => item.nome.toLowerCase() === nome.toLowerCase());
        if (repetido) {
            setAviso("Já existe um grupo com essa descrição.");
            return;
        }
        const id = `cat-${Date.now()}`;
        const nova = {
            ...novaCategoria(null, raizes.length + 1),
            id,
            nome,
            grupo: nome
        };
        gravar([nova, ...lista], "");
        setDescGrupo("");
        setAviso("");
        ir(`edit/${id}`);
    }

    function nomeEmEdicao() {
        if (!editando || !rascunho) {
            return rascunho;
        }
        const campo = document.querySelector(".cat-no-input");
        const nome = nomeCategoria(campo ? campo.value : nomeAnterior);
        if (!nome) {
            return null;
        }
        return rascunho.map((item) => (item.id === editando ? { ...item, nome } : item));
    }

    function salvarArvore() {
        const base = nomeEmEdicao();
        if (!base) {
            setAviso("Informe o nome da categoria.");
            return;
        }
        if (!base.some((item) => String(item.id) === String(editId))) {
            gravar(base, "Grupo excluído.");
            ir("");
            return;
        }
        const ids = idsDaArvore(base, editId);
        const incompleta = base.some((item) => ids.has(String(item.id)) && !String(item.nome || "").trim());
        if (incompleta) {
            setAviso("Informe o nome de todas as categorias.");
            return;
        }
        gravar(base, "Categorias salvas.");
        ir("");
    }

    function adicionarFilho(paiId) {
        const id = `cat-${Date.now()}`;
        setNomeAnterior("");
        setEditando(id);
        setAbertas((abertasAtuais) => new Set([...abertasAtuais, String(paiId)]));
        setAviso("");
        setRascunho((atual) => {
            const base = atual || [];
            const pai = base.find((item) => item.id === paiId);
            const raiz = grupoRaiz(base, paiId);
            const irmaos = filhosDe(base, paiId);
            const nova = {
                ...novaCategoria(paiId, irmaos.length + 1),
                id,
                nome: "",
                grupo: raiz?.grupo || pai?.grupo || pai?.nome || ""
            };
            return [...base, nova];
        });
    }

    function iniciarEdicao(cat) {
        setNomeAnterior(cat.nome || "");
        setEditando(cat.id);
    }

    function confirmarNome(id, valor) {
        if (pularBlur.current) {
            pularBlur.current = false;
            return;
        }
        const nome = nomeCategoria(valor);
        setEditando((atual) => (atual === id ? "" : atual));
        setRascunho((atual) => {
            if (!atual) {
                return atual;
            }
            const item = atual.find((cat) => cat.id === id);
            if (!item) {
                return atual;
            }
            if (!nome) {
                if (!nomeAnterior.trim()) {
                    const ids = idsDaArvore(atual, id);
                    return atual.filter((cat) => !ids.has(String(cat.id)));
                }
                return atual.map((cat) => (cat.id === id ? { ...cat, nome: nomeAnterior } : cat));
            }
            return atual.map((cat) => (cat.id === id ? { ...cat, nome } : cat));
        });
    }

    function cancelarNome() {
        if (!editando) {
            return;
        }
        pularBlur.current = true;
        const id = editando;
        setEditando("");
        setRascunho((atual) => {
            if (!atual) {
                return atual;
            }
            if (!nomeAnterior.trim()) {
                const ids = idsDaArvore(atual, id);
                return atual.filter((cat) => !ids.has(String(cat.id)));
            }
            return atual.map((cat) => (cat.id === id ? { ...cat, nome: nomeAnterior } : cat));
        });
    }

    function excluirNo(id) {
        if (!rascunho) {
            return;
        }
        const item = rascunho.find((cat) => cat.id === id);
        if (!item) {
            return;
        }
        const filhos = filhosDe(rascunho, id);
        const ehRaiz = String(id) === String(editId);
        if (item.nome && (ehRaiz || filhos.length)) {
            const texto = ehRaiz
                ? (filhos.length ? "Excluir este grupo e todas as subcategorias?" : "Excluir este grupo de categorias?")
                : "Esta categoria tem subcategorias. Excluir mesmo assim?";
            if (!window.confirm(texto)) {
                return;
            }
        }
        const ids = idsDaArvore(rascunho, id);
        setEditando((edit) => (ids.has(String(edit)) ? "" : edit));
        setRascunho((atual) => (atual || []).filter((cat) => !ids.has(String(cat.id))));
    }

    function toggleAberto(id) {
        setAbertas((atual) => {
            const prox = new Set(atual);
            const chave = String(id);
            if (prox.has(chave)) {
                prox.delete(chave);
            } else {
                prox.add(chave);
            }
            return prox;
        });
    }

    const rotuloArvores = filtradas.length === 1
        ? "1 árvore de categorias"
        : `${filtradas.length} árvores de categorias`;

    if (editId) {
        return (
            <div className="cat-page cat-arvore-page">
                <div className="cat-crumb-linha">
                    <button type="button" className="cat-voltar" onClick={() => ir("")}>
                        <ChevronLeft size={16} />
                        voltar
                    </button>
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>Início</Link>
                        <span>›</span>
                        <Link to="/contatos#/">Cadastros</Link>
                        <span>›</span>
                        <Link to="/produto_categorias">Categorias dos produtos</Link>
                    </nav>
                </div>

                <h2 className="cat-arvore-titulo">Categorias</h2>
                {aviso ? <p className="cat-aviso">{aviso}</p> : null}

                {raizEdicao ? (
                    <div className="cat-arvore">
                        <ArvoreNo
                            cat={raizEdicao}
                            profundidade={0}
                            lista={arvore}
                            abertas={abertas}
                            editando={editando}
                            onToggle={toggleAberto}
                            onAdd={adicionarFilho}
                            onEdit={iniciarEdicao}
                            onRemove={excluirNo}
                            onCommit={confirmarNome}
                            onCancelNome={cancelarNome}
                        />
                    </div>
                ) : (
                    <p className="cat-vazio">
                        {grupoExiste ? "Este grupo será excluído ao salvar." : "Grupo de categorias não encontrado."}
                    </p>
                )}

                <div className="cat-arvore-foot">
                    <button type="button" className="cat-btn-pri" onClick={salvarArvore} disabled={!grupoExiste && !raizEdicao}>salvar</button>
                    <button type="button" className="cat-link" onClick={() => ir("")}>cancelar</button>
                </div>
            </div>
        );
    }

    return (
        <div className="cat-page has-pager">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                <Link to="/produto_categorias" aria-current="page">Categorias dos produtos</Link>
            </nav>

            <div className="cat-topo">
                <div className="cat-topo-esq">
                    <h2>Categorias dos produtos</h2>
                    <label className="cat-busca">
                        <input
                            value={busca}
                            onChange={(e) => {
                                setBusca(e.target.value);
                                setPagina(1);
                            }}
                            placeholder="Pesquise por descrição"
                        />
                        <Search size={16} />
                    </label>
                </div>
                <div className="cat-acoes">
                    <input
                        ref={arquivoRef}
                        type="file"
                        accept=".csv,.txt,.tsv"
                        hidden
                        onChange={(e) => {
                            importarArquivo(e.target.files?.[0]);
                            e.target.value = "";
                        }}
                    />
                    <div className="cat-drop cat-incluir">
                        <button type="button" className="cat-btn-incluir" onClick={() => { setDescGrupo(""); setAviso(""); setMenuIo(""); ir("add"); }}>
                            <Plus size={16} />
                            Incluir grupo de categorias
                        </button>
                        <button
                            type="button"
                            className={`cat-btn-incluir-mais${menuIo === "mais" ? " is-on" : ""}`}
                            aria-label="Mais ações de categorias"
                            aria-expanded={menuIo === "mais"}
                            onClick={() => setMenuIo(menuIo === "mais" ? "" : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {menuIo === "mais" ? (
                            <div className="cat-menu cat-menu-mais">
                                <button type="button" onClick={() => { arquivoRef.current?.click(); setMenuIo(""); }}>
                                    <Upload size={15} />
                                    importar planilha
                                </button>
                                <button type="button" onClick={() => { baixarModeloCategorias(); setMenuIo(""); }}>
                                    <Download size={15} />
                                    baixar modelo
                                </button>
                                <button type="button" onClick={exportarLista}>
                                    <Download size={15} />
                                    exportar categorias para planilha
                                </button>
                                <button type="button" onClick={() => { setMenuIo(""); abrirAtributos(); }}>
                                    <Tags size={15} />
                                    informar atributos
                                </button>
                                <hr />
                                <button type="button" disabled={!marcados.length} onClick={() => { setMenuIo(""); excluirMarcados(); }}>
                                    <Trash2 size={15} />
                                    excluir selecionadas
                                </button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>

            {aviso && !painelAtributos && !painelGrupo ? <p className="cat-aviso">{aviso}</p> : null}

            <div className="erp-table-scroll">
                <table className="cat-tabela">
                    <thead>
                        <tr>
                            <th className="cat-check">
                                <input
                                    type="checkbox"
                                    checked={todosVisiveis}
                                    onChange={togglePagina}
                                    aria-label="Selecionar grupos desta página"
                                />
                            </th>
                            <th>Descrição</th>
                            <th>Árvore</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visiveis.length === 0 ? (
                            <tr>
                                <td colSpan={3} className="cat-vazio">Nenhum grupo de categorias.</td>
                            </tr>
                        ) : visiveis.map((grupo) => {
                            const temFilhos = filhosDe(lista, grupo.id).length > 0;
                            return (
                                <tr key={grupo.id} className={marcados.includes(grupo.id) ? "is-sel" : ""}>
                                    <td className="cat-check">
                                        <input
                                            type="checkbox"
                                            checked={marcados.includes(grupo.id)}
                                            onChange={() => toggleMarca(grupo.id)}
                                            aria-label={`Selecionar ${grupo.nome}`}
                                        />
                                    </td>
                                    <td>
                                        <button type="button" className="cat-desc" onClick={() => ir(`edit/${grupo.id}`)}>
                                            {grupo.nome}
                                        </button>
                                    </td>
                                    <td>
                                        {temFilhos ? (
                                            <button type="button" className="cat-arvore-link" onClick={() => ir(`edit/${grupo.id}`)}>
                                                Possui subcategorias
                                            </button>
                                        ) : null}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="loc-pagina cat-lista-foot">
                <div className="cat-lista-foot-esq">
                    <span className="cat-pagina-badge">{paginaAtual}</span>
                    {marcados.length ? (
                        <button type="button" className="cat-btn-pri cat-excluir" onClick={excluirMarcados}>
                            <Trash2 size={14} /> excluir categorias
                        </button>
                    ) : null}
                </div>
                <nav className="erp-pager-nav" aria-label="Páginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Anterior">
                        <ChevronLeft size={14} />
                    </button>
                    <button type="button" className="is-on">{paginaAtual}</button>
                    <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
                        <ChevronRight size={14} />
                    </button>
                </nav>
                <div className="cat-lista-foot-dir">
                    <span>{rotuloArvores}</span>
                    <label className="erp-pager-size">
                        <select
                            value={porPagina}
                            onChange={(e) => {
                                setPorPagina(Number(e.target.value));
                                setPagina(1);
                            }}
                            aria-label="Itens por página"
                        >
                            {TAMANHOS.map((tamanho) => (
                                <option key={tamanho} value={tamanho}>{tamanho}</option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>

            {painelAtributos ? (
                <>
                    <button type="button" className="cat-velo" aria-label="Fechar painel" onClick={fecharAtributos} />
                    <aside className="cat-drawer" aria-label="Informar atributos para categoria">
                        <header>
                            <h3>Informar atributos para categoria</h3>
                            <button type="button" className="cat-fechar" onClick={fecharAtributos}>
                                fechar <X size={16} />
                            </button>
                        </header>
                        <label className="cat-campo">
                            <span>Categoria</span>
                            <div className="cat-lookup">
                                <input
                                    value={textoCat}
                                    aria-label="Categoria"
                                    placeholder=""
                                    onChange={(e) => {
                                        setTextoCat(e.target.value);
                                        setCatAtributoId("");
                                        setListaCatAberta(true);
                                    }}
                                    onFocus={() => setListaCatAberta(true)}
                                    onBlur={() => setListaCatAberta(false)}
                                />
                                {textoCat ? (
                                    <button type="button" aria-label="Limpar categoria" onClick={limparCategoria}>
                                        <X size={14} />
                                    </button>
                                ) : null}
                                <Search size={16} />
                                {listaCatAberta ? (
                                    <ul className="cat-lookup-lista">
                                        {opcoesFiltradas.length ? opcoesFiltradas.map((opcao) => (
                                            <li key={opcao.id}>
                                                <button
                                                    type="button"
                                                    onMouseDown={(e) => e.preventDefault()}
                                                    onClick={() => escolherCategoria(opcao.id)}
                                                >
                                                    {opcao.rotulo}
                                                </button>
                                            </li>
                                        )) : <li className="cat-lookup-vazio">Nenhuma categoria encontrada.</li>}
                                    </ul>
                                ) : null}
                            </div>
                        </label>
                        <label className="cat-check-linha">
                            <input type="checkbox" checked={estender} onChange={(e) => setEstender(e.target.checked)} />
                            Estender atributos para categorias filhas
                        </label>
                        <div className="cat-attr-head">
                            <span>Atributo</span>
                            <span>Valor</span>
                        </div>
                        {atributos.map((item, indice) => (
                            <div className="cat-attr-row" key={`${item.nome}-${indice}`}>
                                <button type="button" className="cat-attr-nome" onClick={() => editarAtributo(indice)}>
                                    {item.nome}
                                    {item.campo ? <small>{CAMPOS_EQUIVALENTES.find((campo) => campo.id === item.campo)?.nome}</small> : null}
                                </button>
                                <span className="cat-attr-valor">{item.valor || "—"}</span>
                                <button
                                    type="button"
                                    title="Remover"
                                    onClick={() => setAtributos((atual) => atual.filter((_, i) => i !== indice))}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        ))}
                        <div className="cat-attr-row">
                            <input
                                value={rascunhoAtributo.nome}
                                list="cat-atributos"
                                placeholder="Pesquise pelo nome do atributo"
                                aria-label="Atributo"
                                onChange={(e) => setRascunhoAtributo((atual) => ({ ...atual, nome: e.target.value }))}
                            />
                            <input
                                value={rascunhoAtributo.valor}
                                placeholder="Valor"
                                aria-label="Valor do atributo"
                                onChange={(e) => setRascunhoAtributo((atual) => ({ ...atual, valor: e.target.value }))}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        incluirAtributo(true);
                                    }
                                }}
                            />
                            <div className="cat-attr-acoes">
                                <button type="button" className="cat-attr-salvar" onClick={() => incluirAtributo(true)}>
                                    salvar <Check size={14} />
                                </button>
                                <button
                                    type="button"
                                    title="Limpar atributo"
                                    aria-label="Limpar atributo"
                                    onClick={() => setRascunhoAtributo(ATRIBUTO_VAZIO)}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                        <button type="button" className="cat-add-link" onClick={() => incluirAtributo(true)}>
                            <Plus size={14} /> adicionar atributo
                        </button>
                        <label className="cat-campo">
                            <span>Nome</span>
                            <input
                                value={rascunhoAtributo.nome}
                                aria-label="Nome do atributo"
                                onChange={(e) => setRascunhoAtributo((atual) => ({ ...atual, nome: e.target.value }))}
                            />
                        </label>
                        <label className="cat-campo">
                            <span>Campo equivalente no produto</span>
                            <select
                                value={rascunhoAtributo.campo}
                                aria-label="Campo equivalente no produto"
                                onChange={(e) => setRascunhoAtributo((atual) => ({ ...atual, campo: e.target.value }))}
                            >
                                {CAMPOS_EQUIVALENTES.map((campo) => (
                                    <option key={campo.id || "nenhum"} value={campo.id}>{campo.nome}</option>
                                ))}
                            </select>
                        </label>
                        {aviso ? <p className="cat-aviso">{aviso}</p> : null}
                        <div className="cat-drawer-foot">
                            <button type="button" className="cat-btn-pri" onClick={aplicarAtributos}>salvar</button>
                            <button type="button" className="cat-link" onClick={fecharAtributos}>cancelar</button>
                        </div>
                        <datalist id="cat-atributos">
                            {ATRIBUTOS_COMUNS.map((item) => <option key={item} value={item} />)}
                        </datalist>
                    </aside>
                </>
            ) : null}

            {painelGrupo ? (
                <>
                    <button type="button" className="cat-velo" aria-label="Fechar painel" onClick={() => { setAviso(""); ir(""); }} />
                    <aside className="cat-drawer" aria-label="Grupo de categorias">
                        <header>
                            <h3>Grupo de categorias</h3>
                            <button type="button" className="cat-fechar" onClick={() => { setAviso(""); ir(""); }}>
                                fechar <X size={16} />
                            </button>
                        </header>
                        <label className="cat-campo">
                            <span>Descrição do grupo</span>
                            <input
                                value={descGrupo}
                                autoFocus
                                onChange={(e) => aoDigitarNome(e, setDescGrupo)}
                                onBlur={(e) => setDescGrupo(capitalizarNome(e.target.value))}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        salvarGrupo();
                                    }
                                }}
                            />
                        </label>
                        {aviso ? <p className="cat-aviso">{aviso}</p> : null}
                        <div className="cat-drawer-foot">
                            <button type="button" className="cat-btn-pri" onClick={salvarGrupo}>salvar</button>
                            <button type="button" className="cat-link" onClick={() => { setAviso(""); ir(""); }}>cancelar</button>
                        </div>
                    </aside>
                </>
            ) : null}
        </div>
    );
}
