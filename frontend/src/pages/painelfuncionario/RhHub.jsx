import { Link } from "react-router-dom";
import {
    BadgeCheck,
    CalendarDays,
    ChevronRight,
    FileOutput,
    FilePlus,
    GraduationCap,
    Layers,
    LayoutGrid,
    UserPlus,
    UserRoundMinus
} from "lucide-react";

import ROTAS from "../../constants/rotas";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/rh.css";

const ATALHOS = [
    {
        id: "solicitacao",
        nome: "Solicitação Geral",
        detalhe: "Abrir nova solicitação",
        rota: "/rh/solicitacao",
        Icon: FilePlus
    },
    {
        id: "empregado",
        nome: "Cadastro de Empregado",
        detalhe: "Incluir ou editar funcionários",
        rota: "/rh/cadastro/empregado",
        Icon: UserPlus
    },
    {
        id: "contribuinte",
        nome: "Cadastro de Contribuinte",
        detalhe: "Dados fiscais e previdenciários",
        rota: "/rh/cadastro/contribuinte",
        Icon: BadgeCheck
    },
    {
        id: "estagiario",
        nome: "Cadastro de Estagiário",
        detalhe: "Gerenciar estagiários",
        rota: "/rh/cadastro/estagiario",
        Icon: GraduationCap
    },
    {
        id: "ferias-aviso",
        nome: "Aviso Prévio de Férias",
        detalhe: "Emitir aviso de férias",
        rota: "/rh/ferias-aviso",
        Icon: CalendarDays
    },
    {
        id: "ferias-calculo",
        nome: "Cálculo de Férias",
        detalhe: "Calcular e programar férias",
        rota: "/rh/ferias-calculo",
        Icon: CalendarDays
    },
    {
        id: "rescisao-aviso",
        nome: "Aviso Prévio de Rescisão",
        detalhe: "Emitir aviso de desligamento",
        rota: "/rh/rescisao-aviso",
        Icon: FileOutput
    },
    {
        id: "rescisao-calculo",
        nome: "Cálculo de Rescisão",
        detalhe: "Calcular verbas rescisórias",
        rota: "/rh/rescisao-calculo",
        Icon: LayoutGrid
    },
    {
        id: "afastamento",
        nome: "Afastamento de Empregado",
        detalhe: "Registrar e acompanhar",
        rota: "/rh/afastamento",
        Icon: UserRoundMinus
    },
    {
        id: "rubricas",
        nome: "Lançamento de Rubricas",
        detalhe: "Gerenciar rubricas da folha",
        rota: "/rh/rubricas",
        Icon: Layers
    }
];

function Ondas() {
    return (
        <div className="rh-ondas" aria-hidden="true">
            <svg className="rh-onda rh-onda-topo" viewBox="0 0 1440 280" preserveAspectRatio="none">
                <path fill="#ffc2df" d="M0 80C180 20 280 10 460 70c160 54 240 90 420 40 200-56 320-20 560 30v140H0Z" opacity="0.55" />
                <path fill="#ff9ecb" d="M180 40c220-70 340-20 520 30 210 58 340 10 740-20v90C1120 180 980 150 760 110 520 66 360 90 180 150Z" opacity="0.45" />
            </svg>
            <svg className="rh-onda rh-onda-base" viewBox="0 0 1440 220" preserveAspectRatio="none">
                <path fill="#ffd0e8" d="M0 90c220 70 380 40 560-10 200-56 360-20 560 40 120 36 220 20 320-10v110H0Z" opacity="0.7" />
                <path fill="#ffb3d6" d="M0 150c260 40 420-20 640-30 240-12 380 40 800 10v90H0Z" opacity="0.55" />
            </svg>
        </div>
    );
}

export default function RhHub() {
    return (
        <div className="rh-page rh-hub">
            <Ondas />
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/funcionarios">Funcionários</Link>
                <span>›</span>
                <span>RH</span>
            </nav>
            <header className="rh-head">
                <div>
                    <h2>RH – Gestão de Pessoas</h2>
                    <p>Cadastros, férias, rescisão, afastamentos, controle de ponto e rubricas da folha.</p>
                </div>
            </header>
            <div className="rh-tiles">
                {ATALHOS.map((atalho) => {
                    const Icon = atalho.Icon;
                    return (
                        <Link key={atalho.id} to={atalho.rota} className="rh-tile">
                            <span className="rh-tile-ico">
                                <Icon size={22} strokeWidth={1.8} />
                            </span>
                            <span className="rh-tile-txt">
                                <strong>{atalho.nome}</strong>
                                <small>{atalho.detalhe}</small>
                            </span>
                            <ChevronRight className="rh-tile-seta" size={18} strokeWidth={1.8} />
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
