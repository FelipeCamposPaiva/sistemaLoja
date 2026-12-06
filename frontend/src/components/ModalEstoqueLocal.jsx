import { useEffect, useState } from "react";
import { ArrowRightLeft, Check, MapPin, MapPinOff, Store, Warehouse, X } from "lucide-react";

import { catalogoLocalizacoes, normPrateleira, prateleiraNoDeposito, sugerirLocalizacao } from "../services/localizacao";
import { lojasDeposito, saldosProduto, transferirEntreLocais } from "../services/estoqueLocais";
import { urlMidia } from "../services/produtoMidia.service";

function qtd(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export default function ModalEstoqueLocal({
    produto,
    modo,
    prateleiraAtual,
    produtos = [],
    vinculo,
    deposito,
    lote = [],
    prateleirasMistas = false,
    onFechar,
    onPrateleira,
    onAviso,
    onTransferiu
}) {
    const [saldos, setSaldos] = useState([]);
    const [origem, setOrigem] = useState("");
    const [destino, setDestino] = useState("");
    const [quantidade, setQuantidade] = useState("1");
    const [prateleira, setPrateleira] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState("");

    const prateleiras = catalogoLocalizacoes(produtos).filter((nome) => {
        const dono = vinculo?.donos?.[normPrateleira(nome)];
        return !dono || dono === deposito?.codigo;
    });
    const lojas = lojasDeposito(saldos);

    useEffect(() => {
        setPrateleira("");
        setErro("");
    }, [produto, prateleiraAtual]);

    useEffect(() => {
        if (modo !== "loja" && modo !== "ver") {
            return undefined;
        }
        let vivo = true;
        (async () => {
            try {
                const lista = await saldosProduto(produto);
                if (!vivo) {
                    return;
                }
                setSaldos(lista);
                onTransferiu?.();
                const comSaldo = lista.find((l) => Number(l.quantidade) > 0 && l.tipo === "LOJA") || lista.find((l) => Number(l.quantidade) > 0);
                const outra = lista.find((l) => l.tipo === "LOJA" && String(l.id) !== String(comSaldo?.id));
                setOrigem(String(comSaldo?.id || lista[0]?.id || ""));
                setDestino(String(outra?.id || ""));
            } catch (falha) {
                if (vivo) {
                    setErro(falha.message || "Não foi possível ler os saldos.");
                }
            }
        })();
        return () => {
            vivo = false;
        };
    }, [produto, modo]);

    const alvos = (lote.length ? lote : [produto]).filter(Boolean);

    async function confirmarLoja() {
        setErro("");
        setOcupado(true);
        try {
            let lista = [];
            for (const item of alvos) {
                lista = await transferirEntreLocais(
                    item,
                    Number(origem),
                    Number(destino),
                    quantidade,
                    `Transferência instantânea de ${item?.nome || "produto"}`
                );
            }
            setSaldos(lista);
            onTransferiu?.();
            onAviso?.(alvos.length > 1
                ? `${alvos.length} produtos transferidos, ${qtd(quantidade)} un cada.`
                : `Transferido ${qtd(quantidade)} para a loja de destino.`);
            onFechar();
        } catch (falha) {
            setErro(falha.message || "Não foi possível transferir.");
            onTransferiu?.();
        } finally {
            setOcupado(false);
        }
    }

    const titulo = {
        ver: "Onde está o estoque",
        prateleira: "Trocar prateleira",
        loja: "Transferir estoque"
    }[modo] || "Estoque";
    const total = saldos.reduce((soma, local) => soma + Number(local.quantidade || 0), 0);
    const capa = produto?.imagem || produto?.fotos?.[0]?.url;
    const letra = alvos.length > 1
        ? String(alvos.length)
        : String(produto?.nome || "?").trim().charAt(0).toUpperCase();
    const nomeAlvo = alvos.length > 1 ? `${alvos.length} produtos selecionados` : (produto?.nome || "");

    return (
        <div className="loc-modal-overlay" onClick={onFechar}>
            <div className={`loc-modal${modo === "ver" ? " is-vista" : " is-largo"}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                <header>
                    <div>
                        {modo === "ver" || modo === "loja" || modo === "prateleira" ? null : <span>ESTOQUE POR LOCAL</span>}
                        <h3>{titulo}</h3>
                        <p>
                            {modo === "loja"
                                ? "Transferência instantânea entre locais de estoque."
                                : modo === "prateleira"
                                    ? `A troca vale só para ${deposito?.nome || "este depósito"}.`
                                    : modo === "ver"
                                        ? "Distribuição deste produto por local."
                                        : produto?.nome}
                        </p>
                    </div>
                    <button type="button" onClick={onFechar} aria-label="Fechar">
                        <X size={16} />
                    </button>
                </header>

                {modo === "loja" || modo === "ver" ? (
                    <>
                        <div className="loc-trans-prod">
                            <span className="loc-trans-thumb">
                                {capa ? <img src={urlMidia(capa)} alt="" /> : letra}
                            </span>
                            <div>
                                <small>Produto</small>
                                <strong>{nomeAlvo}</strong>
                            </div>
                        </div>
                        <div className="loc-trans-disp">
                            <div>
                                <b>Disponibilidade</b>
                                <span>Distribuição por local</span>
                            </div>
                            <p>Total disponível: <strong>{qtd(total)} unidades</strong></p>
                        </div>
                        {modo === "ver" ? (
                            <p className="loc-onde-resumo">
                                {saldos.some((local) => Number(local.quantidade) > 0)
                                    ? saldos.filter((local) => Number(local.quantidade) > 0).map((local) => `${qtd(local.quantidade)} un em ${local.nome}`).join(" · ")
                                    : "Nenhuma unidade nestes locais."}
                            </p>
                        ) : null}
                    </>
                ) : null}

                {modo === "ver" || modo === "loja" ? (
                    <ul className="loc-saldos is-trans">
                        {saldos.map((local) => {
                            const nomePrateleira = prateleiraNoDeposito(produto, local.codigo, vinculo);
                            const quantidadeLocal = Number(local.quantidade || 0);
                            const Icone = local.tipo === "LOJA" ? Store : Warehouse;
                            return (
                                <li key={local.id} className={quantidadeLocal > 0 ? "is-com" : ""}>
                                    <span className="loc-trans-ico" aria-hidden="true">
                                        {quantidadeLocal > 0 ? <Check size={14} /> : <Icone size={15} />}
                                    </span>
                                    <span>
                                        {local.nome}
                                        {nomePrateleira ? <small>{nomePrateleira}</small> : null}
                                    </span>
                                    <strong className={quantidadeLocal < 0 ? "is-neg" : ""}>
                                        {qtd(local.quantidade)} un
                                    </strong>
                                </li>
                            );
                        })}
                    </ul>
                ) : null}

                {modo === "prateleira" ? (
                    <>
                        <div className="loc-trans-prod">
                            <span className="loc-trans-thumb">
                                {capa ? <img src={urlMidia(capa)} alt="" /> : letra}
                            </span>
                            <div>
                                <small>Produto</small>
                                <strong>{nomeAlvo}</strong>
                            </div>
                        </div>
                        <div className="loc-prat-atual">
                            <MapPin size={16} />
                            <div>
                                <span>Prateleira neste depósito</span>
                                <strong>{prateleirasMistas ? "Prateleiras diferentes" : (prateleiraAtual || "Sem prateleira")}</strong>
                            </div>
                        </div>
                        <div className="loc-modal-form">
                            <label>
                                Nova prateleira
                                <input
                                    list="locs-prateleira-modal"
                                    value={prateleira}
                                    onChange={(e) => setPrateleira(e.target.value)}
                                    placeholder="Digite ou escolha outra prateleira"
                                    autoFocus
                                />
                                <datalist id="locs-prateleira-modal">
                                    {prateleiras.filter((item) => normPrateleira(item) !== normPrateleira(prateleiraAtual)).map((item) => (
                                        <option key={item} value={item} />
                                    ))}
                                </datalist>
                            </label>
                            <p className="loc-modal-nota">Cada prateleira pertence a um depósito só. O mesmo código não pode existir em outro lugar.</p>
                            <div className="loc-modal-acoes loc-prat-aux">
                                <button
                                    type="button"
                                    className="loc-btn"
                                    onClick={() => setPrateleira(sugerirLocalizacao(produto))}
                                >
                                    Sugerir pelo grupo
                                </button>
                                <button
                                    type="button"
                                    className="loc-btn"
                                    onClick={() => onPrateleira("")}
                                    disabled={!prateleiraAtual && alvos.length < 2}
                                >
                                    <MapPinOff size={15} /> Não está mais nesta prateleira
                                </button>
                            </div>
                            <div className="loc-modal-acoes">
                                <button type="button" className="loc-btn" onClick={onFechar}>Cancelar</button>
                                <button
                                    type="button"
                                    className="loc-btn-pri"
                                    disabled={!prateleira.trim() || normPrateleira(prateleira) === normPrateleira(prateleiraAtual)}
                                    onClick={() => onPrateleira(prateleira.trim())}
                                >
                                    <ArrowRightLeft size={15} /> {alvos.length > 1 ? `Trocar ${alvos.length} produtos` : "Transferir de prateleira"}
                                </button>
                            </div>
                        </div>
                    </>
                ) : null}

                {modo === "loja" ? (
                    <div className="loc-modal-form loc-trans-form">
                        <label>
                            Origem *
                            <select value={origem} onChange={(e) => setOrigem(e.target.value)}>
                                {saldos.map((local) => (
                                    <option key={local.id} value={local.id}>
                                        {local.nome} ({qtd(local.quantidade)})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Destino (loja) *
                            <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                                {(lojas.length ? lojas : saldos).filter((l) => String(l.id) !== String(origem)).map((local) => (
                                    <option key={local.id} value={local.id}>
                                        {local.nome}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Quantidade *
                            <input
                                type="number"
                                min="0.01"
                                step="1"
                                value={quantidade}
                                onChange={(e) => setQuantidade(e.target.value)}
                            />
                        </label>
                        {erro ? <p className="loc-modal-erro">{erro}</p> : null}
                        <div className="loc-modal-acoes">
                            <button type="button" className="loc-btn" onClick={onFechar}>Cancelar</button>
                            {alvos.length > 1 ? <p className="loc-modal-nota">A quantidade informada sai de cada produto selecionado.</p> : null}
                            <button type="button" className="loc-btn-pri" disabled={ocupado} onClick={confirmarLoja}>
                                <ArrowRightLeft size={15} /> {alvos.length > 1 ? `Transferir ${alvos.length} produtos` : "Transferir agora"}
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
