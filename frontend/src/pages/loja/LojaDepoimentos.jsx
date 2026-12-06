import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function LojaDepoimentos({ cfg }) {
    const titulo = cfg.textos?.depoimentos || "Quem já comprou e recomenda";
    const itens = (cfg.depoimentos || []).filter((item) => item?.texto || item?.nome).slice(0, 5);
    const [ini, setIni] = useState(0);
    const [passo, setPasso] = useState(3);

    useEffect(() => {
        const aplicar = () => {
            const largura = window.innerWidth;
            setPasso(largura <= 640 ? 1 : largura <= 980 ? 2 : 3);
        };
        aplicar();
        window.addEventListener("resize", aplicar);
        return () => window.removeEventListener("resize", aplicar);
    }, []);

    useEffect(() => {
        if (cfg.tema?.depoimentosAuto === false || itens.length <= passo) {
            return undefined;
        }
        const id = window.setInterval(() => {
            setIni((atual) => (atual + passo >= itens.length ? 0 : atual + passo));
        }, 4000);
        return () => window.clearInterval(id);
    }, [cfg.tema?.depoimentosAuto, itens.length, passo]);

    if (cfg.tema?.depoimentos === false || !itens.length) {
        return null;
    }

    const visiveis = itens.slice(ini, ini + passo);
    return (
        <section className="lj-sec">
            <div className="lj-sec-head">
                <h2 className="lj-center">{titulo}</h2>
                {itens.length > passo ? (
                    <div className="lj-arrows">
                        <button type="button" disabled={ini <= 0} onClick={() => setIni((n) => Math.max(0, n - passo))} aria-label="Anterior">
                            <ChevronLeft size={18} />
                        </button>
                        <button type="button" disabled={ini + passo >= itens.length} onClick={() => setIni((n) => n + passo)} aria-label="Próximo">
                            <ChevronRight size={18} />
                        </button>
                    </div>
                ) : null}
            </div>
            <div className="lj-deps">
                {visiveis.map((item) => {
                    const corpo = (
                        <>
                            {item.avatar ? <img src={item.avatar} alt="" className="lj-avatar" /> : null}
                            <p>“{item.texto}”</p>
                            <strong>{item.nome}</strong>
                            {item.cidade ? <small>{item.cidade}</small> : null}
                        </>
                    );
                    return item.link ? (
                        <a key={`${item.nome}-${item.link}`} href={item.link} target="_blank" rel="noopener noreferrer" className="lj-dep">
                            {corpo}
                        </a>
                    ) : (
                        <article key={item.nome} className="lj-dep">{corpo}</article>
                    );
                })}
            </div>
        </section>
    );
}
