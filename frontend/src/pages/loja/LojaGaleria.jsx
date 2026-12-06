import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export default function LojaGaleria({ fotos, visual, modelo, largura, alturaMini }) {
    const [indice, setIndice] = useState(0);
    const [zoom, setZoom] = useState(false);
    const arraste = useRef(null);
    const lista = fotos.length ? fotos : [];
    const modo = Number(modelo) || 1;
    const atual = lista[indice] || "";

    function ir(proximo) {
        if (!lista.length) {
            return;
        }
        const passo = modo === 2 ? 2 : 1;
        const total = lista.length;
        setIndice((atualIndice) => (atualIndice + proximo * passo + total) % total);
    }

    function soltar(evento) {
        if (arraste.current == null) {
            return;
        }
        const delta = evento.clientX - arraste.current;
        arraste.current = null;
        if (Math.abs(delta) > 40) {
            ir(delta < 0 ? 1 : -1);
        }
    }

    if (!lista.length) {
        return (
            <div className="lj-pg-foto" style={{ background: visual.bg }}>
                <span>{visual.emoji}</span>
            </div>
        );
    }

    const par = modo === 2 ? [lista[indice % lista.length], lista[(indice + 1) % lista.length]].filter(Boolean) : [];

    return (
        <div className={`lj-pg-galeria is-m${modo}`}>
            {modo === 3 ? (
                <div className="lj-pg-grid">
                    {lista.map((foto, i) => (
                        <button key={foto} type="button" className="lj-pg-grid-item" onClick={() => { setIndice(i); setZoom(true); }}>
                            <img src={foto} alt="" />
                        </button>
                    ))}
                </div>
            ) : (
                <div
                    className="lj-pg-palco"
                    style={{ maxWidth: modo === 2 ? 920 : Number(largura) || 600 }}
                    onPointerDown={(evento) => { arraste.current = evento.clientX; }}
                    onPointerUp={soltar}
                    onPointerCancel={() => { arraste.current = null; }}
                >
                    {modo === 2 ? par.map((foto) => (
                        <button key={foto} type="button" className="lj-pg-par" onClick={() => setZoom(true)}>
                            <img src={foto} alt="" />
                        </button>
                    )) : (
                        <button type="button" className="lj-pg-main" onClick={() => setZoom(true)}>
                            <img src={atual} alt="" />
                        </button>
                    )}
                    {lista.length > 1 ? (
                        <>
                            <button type="button" className="lj-pg-seta is-esq" onClick={() => ir(-1)} aria-label="Foto anterior"><ChevronLeft size={18} /></button>
                            <button type="button" className="lj-pg-seta is-dir" onClick={() => ir(1)} aria-label="Próxima foto"><ChevronRight size={18} /></button>
                        </>
                    ) : null}
                </div>
            )}
            {modo === 1 && lista.length > 1 ? (
                <div className="lj-pg-thumbs" style={{ maxHeight: Number(alturaMini) || 140 }}>
                    {lista.map((foto, i) => (
                        <button key={foto} type="button" className={i === indice ? "is-on" : ""} onClick={() => setIndice(i)}>
                            <img src={foto} alt="" style={{ height: Number(alturaMini) || 140 }} />
                        </button>
                    ))}
                </div>
            ) : null}
            {lista.length > 1 && modo !== 3 ? (
                <div className="lj-pg-dots">
                    {lista.map((foto, i) => (
                        <button key={foto} type="button" className={i === indice ? "is-on" : ""} onClick={() => setIndice(i)} aria-label={`Foto ${i + 1}`} />
                    ))}
                </div>
            ) : null}
            {zoom ? (
                <div className="lj-pg-zoom" onClick={() => setZoom(false)}>
                    <button type="button" className="lj-pg-zoom-x" aria-label="Fechar"><X size={18} /></button>
                    <img src={atual || par[0]} alt="" onClick={(evento) => evento.stopPropagation()} />
                </div>
            ) : null}
        </div>
    );
}
