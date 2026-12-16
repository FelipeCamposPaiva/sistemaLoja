import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { buscarClientePorChave } from "../services/clientes.service";
import { rotaContato } from "../constants/rotas";

import PublicRoute from "./guard/PublicRoute";
import PrivateRoute from "./guard/PrivateRoute";
import AppLayout from "../layout/AppLayout";
import MENU from "../constants/menu";
import Loader from "../components/Loader";

const Login = lazy(() => import("../pages/auth/Login"));
const ForgotPassword = lazy(() => import("../pages/auth/ForgotPassword"));
const Indice = lazy(() => import("../pages/inicio/Indice"));
const Dashboard = lazy(() => import("../pages/inicio/Dashboard"));
const DetalhesVersao = lazy(() => import("../pages/inicio/DetalhesVersao"));
const Agenda = lazy(() => import("../pages/inicio/Agenda"));
const Integracoes = lazy(() => import("../pages/inicio/Integracoes"));
const IntegracaoEditar = lazy(() => import("../pages/inicio/IntegracaoEditar"));
const ClientesFornecedores = lazy(() => import("../pages/cadastros/ClientesFornecedores"));
const Produtos = lazy(() => import("../pages/cadastros/Produtos"));
const ProblemasFiscais = lazy(() => import("../pages/cadastros/ProblemasFiscais"));
const PrecosAnuncio = lazy(() => import("../pages/cadastros/PrecosAnuncio"));
const Categorias = lazy(() => import("../pages/cadastros/Categorias"));
const Marcas = lazy(() => import("../pages/cadastros/Marcas"));
const Vendedores = lazy(() => import("../pages/cadastros/Vendedores"));
const Moveis = lazy(() => import("../pages/cadastros/Moveis"));
const MovelForm = lazy(() => import("../pages/cadastros/MovelForm"));
const Maquinas = lazy(() => import("../pages/cadastros/Maquinas"));
const MaquinaPublica = lazy(() => import("../pages/cadastros/MaquinaPublica"));
const Embalagens = lazy(() => import("../pages/cadastros/Embalagens"));
const ServicosCadastro = lazy(() => import("../pages/cadastros/Servicos"));
const Ferramentas = lazy(() => import("../pages/inicio/Ferramentas"));
const FerramentaLista = lazy(() => import("../pages/ferramentas/FerramentaLista"));
const Sintegra = lazy(() => import("../pages/ferramentas/Sintegra"));
const Anexos = lazy(() => import("../pages/ferramentas/Anexos"));
const ResumoSincronizacoes = lazy(() => import("../pages/ferramentas/ResumoSincronizacoes"));
const SincronizacoesMultiempresa = lazy(() => import("../pages/ferramentas/SincronizacoesMultiempresa"));
const Importador = lazy(() => import("../pages/ferramentas/Importador"));
const ImportadorGestor = lazy(() => import("../pages/ferramentas/ImportadorGestor"));
const Ponto = lazy(() => import("../pages/painelfuncionario/Ponto"));
const Funcionarios = lazy(() => import("../pages/painelfuncionario/Funcionarios"));
const FuncionarioFicha = lazy(() => import("../pages/painelfuncionario/FuncionarioFicha"));
const Ferias = lazy(() => import("../pages/painelfuncionario/Ferias"));
const RhFolha = lazy(() => import("../pages/painelfuncionario/RhFolha"));
const InformesRendimentos = lazy(() => import("../pages/painelfuncionario/InformesRendimentos"));
const Comissoes = lazy(() => import("../pages/painelfuncionario/Comissoes"));
const RhHub = lazy(() => import("../pages/painelfuncionario/RhHub"));
const RhCadastro = lazy(() => import("../pages/painelfuncionario/RhCadastro"));
const RhMovimento = lazy(() => import("../pages/painelfuncionario/RhMovimento"));
const RhSolicitacao = lazy(() => import("../pages/painelfuncionario/RhSolicitacao"));
const PainelProducao = lazy(() => import("../pages/servicos/PainelProducao/Producao"));
const ProducaoGrafica = lazy(() => import("../pages/servicos/ProducaoGrafica.jsx"));
const OrdensProducao = lazy(() => import("../pages/servicos/OrdensProducao.jsx"));
const OrdemServico = lazy(() => import("../pages/servicos/OS/OrdemServico"));
const Orcamentos = lazy(() => import("../pages/servicos/OS/Orcamentos"));
const ExportadorOS = lazy(() => import("../pages/servicos/OS/ExportadorOS"));
const ImportadorOS = lazy(() => import("../pages/servicos/OS/ImportadorOS"));
const RelatorioTecnicos = lazy(() => import("../pages/servicos/OS/RelatorioTecnicos"));
const RelatorioGrupo = lazy(() => import("../pages/shared/RelatorioGrupo"));
const RelatoriosCadastros = lazy(() => import("../pages/cadastros/RelatoriosCadastros"));
const NfsOs = lazy(() => import("../pages/servicos/OS/NfsOs"));
const NotasServico = lazy(() => import("../pages/servicos/NotasServico"));
const RelatoriosServicos = lazy(() => import("../pages/servicos/RelatoriosServicos"));
const RelatoriosSistema = lazy(() => import("../pages/servicos/RelatoriosSistema"));
const RelatorioServicoRunner = lazy(() => import("../pages/servicos/RelatorioServicoRunner"));
const Tecnicos = lazy(() => import("../pages/cadastros/Tecnicos"));
const NotasEntrada = lazy(() => import("../pages/suprimentos/NotasEntrada"));
const NotaEntradaForm = lazy(() => import("../pages/suprimentos/NotaEntradaForm"));
const ContratosServicos = lazy(() => import("../pages/servicos/ContratosServicos"));
const Cobrancas = lazy(() => import("../pages/servicos/Cobrancas"));
const ControleEstoque = lazy(() => import("../pages/suprimentos/ControleEstoque"));
const AuditoriaEstoque = lazy(() => import("../pages/suprimentos/AuditoriaEstoque"));
const NecessidadesCompra = lazy(() => import("../pages/suprimentos/NecessidadesCompra"));
const GiroEstoque = lazy(() => import("../pages/suprimentos/GiroEstoque"));
const FCI = lazy(() => import("../pages/suprimentos/FCI"));
const ServicosTomados = lazy(() => import("../pages/suprimentos/ServicosTomados"));
const OrdensCompra = lazy(() => import("../pages/suprimentos/OrdensCompra"));
const Inventario = lazy(() => import("../pages/suprimentos/Inventario"));
const Localizacoes = lazy(() => import("../pages/cadastros/Localizacoes"));
const Crm = lazy(() => import("../pages/ecommerce/Crm"));
const LojaAdmin = lazy(() => import("../pages/ecommerce/LojaAdmin"));
const LojaPainel = lazy(() => import("../pages/ecommerce/LojaPainel"));
const LojaLayout = lazy(() => import("../pages/loja/LojaLayout"));
const LojaHome = lazy(() => import("../pages/loja/LojaHome"));
const LojaCatalogo = lazy(() => import("../pages/loja/LojaCatalogo"));
const LojaProduto = lazy(() => import("../pages/loja/LojaProduto"));
const LojaCarrinho = lazy(() => import("../pages/loja/LojaCarrinho"));
const LojaCheckout = lazy(() => import("../pages/loja/LojaCheckout"));
const LojaConta = lazy(() => import("../pages/loja/LojaConta"));
const LojaPagina = lazy(() => import("../pages/loja/LojaPagina"));
const LojaDesejos = lazy(() => import("../pages/loja/LojaDesejos"));
const LojaFale = lazy(() => import("../pages/loja/LojaFale"));
const PDV = lazy(() => import("../pages/vendas/PDV"));
const Promocoes = lazy(() => import("../pages/vendas/Promocoes"));
const PedidoVenda = lazy(() => import("../pages/vendas/PedidoVenda"));
const NotaFiscal = lazy(() => import("../pages/vendas/NotaFiscal"));
const NotasFiscaisConsumidor = lazy(() => import("../pages/vendas/NotasFiscaisConsumidor"));
const Separacao = lazy(() => import("../pages/vendas/Separacao"));
const Expedicao = lazy(() => import("../pages/vendas/Expedicao"));
const DevolucoesVenda = lazy(() => import("../pages/vendas/DevolucoesVenda"));
const ContasReceber = lazy(() => import("../pages/financas/ContasReceber"));
const ContasPagar = lazy(() => import("../pages/financas/ContasPagar"));
const Caixa = lazy(() => import("../pages/financas/Caixa"));
const Balancete = lazy(() => import("../pages/financas/Balancete"));
const CobrancaBancaria = lazy(() => import("../pages/financas/CobrancaBancaria"));
const BalancoPatrimonial = lazy(() => import("../pages/financas/BalancoPatrimonial"));
const DadosConta = lazy(() => import("../pages/inicio/DadosConta"));
const Configuracoes = lazy(() => import("../pages/configuracoes/Configuracoes"));
const Empresa = lazy(() => import("../pages/configuracoes/Empresa"));
const DadosUsuario = lazy(() => import("../pages/configuracoes/DadosUsuario"));
const UsuariosSistema = lazy(() => import("../pages/configuracoes/UsuariosSistema"));
const ServidorEmail = lazy(() => import("../pages/configuracoes/ServidorEmail"));
const EnvioDocumentos = lazy(() => import("../pages/configuracoes/EnvioDocumentos"));
const EtiquetasConfig = lazy(() => import("../pages/configuracoes/EtiquetasConfig"));
const AgendaConfig = lazy(() => import("../pages/configuracoes/AgendaConfig"));
const ApagarDados = lazy(() => import("../pages/configuracoes/ApagarDados"));
const InterfaceUsuario = lazy(() => import("../pages/configuracoes/InterfaceUsuario"));
const NotificacoesConfig = lazy(() => import("../pages/configuracoes/NotificacoesConfig"));
const PrintNodeConfig = lazy(() => import("../pages/configuracoes/PrintNodeConfig"));
const MultiEmpresas = lazy(() => import("../pages/configuracoes/MultiEmpresas"));
const SistemaUnidade = lazy(() => import("../pages/configuracoes/SistemaUnidade"));
const AplicativosApi = lazy(() => import("../pages/configuracoes/AplicativosApi"));
const TokenApi = lazy(() => import("../pages/configuracoes/TokenApi"));
const ConfiguracoesApi = lazy(() => import("../pages/configuracoes/ConfiguracoesApi"));
const WebhooksConfig = lazy(() => import("../pages/configuracoes/WebhooksConfig"));
const FinanceiroJuros = lazy(() => import("../pages/configuracoes/FinanceiroJuros"));
const Auditoria = lazy(() => import("../pages/configuracoes/Auditoria"));
const NotFound = lazy(() => import("../pages/errors/NotFound"));
const Forbidden = lazy(() => import("../pages/errors/Forbidden"));
const Modulo = lazy(() => import("../pages/shared/Modulo"));

function ContatoRedirect() {
    const { id } = useParams();
    const [destino, setDestino] = useState("");
    useEffect(() => {
        let vivo = true;
        buscarClientePorChave(id)
            .then((contato) => {
                if (vivo) {
                    setDestino(rotaContato(contato));
                }
            })
            .catch(() => {
                if (vivo) {
                    setDestino(`/contatos#/edit/${encodeURIComponent(id)}`);
                }
            });
        return () => {
            vivo = false;
        };
    }, [id]);
    if (!destino) {
        return null;
    }
    return <Navigate to={destino} replace />;
}

function OsRedirect() {
    const { id } = useParams();
    if (!id || id === "nova") {
        return <Navigate to="/ordem_servicos#add" replace />;
    }
    return <Navigate to={`/ordem_servicos#edit/${id}`} replace />;
}

function RedirectVendas() {
    const { search } = useLocation();
    return <Navigate to={{ pathname: "/vendas", search, hash: "list" }} replace />;
}

function RedirectFerramentas() {
    const { search } = useLocation();
    return <Navigate to={{ pathname: "/ferramentas_geral", search }} replace />;
}

function RedirectPreferencias() {
    const { search } = useLocation();
    return <Navigate to={{ pathname: "/preferencias_geral", search }} replace />;
}

function RedirectPedidosCompra() {
    const { search } = useLocation();
    return <Navigate to={{ pathname: "/pedidos_compra", search, hash: "list" }} replace />;
}

function RedirectReajustePrecos() {
    const { search } = useLocation();
    const params = new URLSearchParams(search);
    params.set("reajustar_precos", "1");
    return <Navigate to={{ pathname: "/relatorio_produtos_lista_precos", search: `?${params.toString()}` }} replace />;
}

function RelatorioListaPrecos() {
    const { search } = useLocation();
    const params = new URLSearchParams(search);
    if (params.get("reajustar_precos") !== "1") {
        params.set("reajustar_precos", "1");
        return <Navigate to={{ pathname: "/relatorio_produtos_lista_precos", search: `?${params.toString()}` }} replace />;
    }
    return <Promocoes />;
}

function RedirectPreservando({ para, hashPadrao = "" }) {
    const { search, hash } = useLocation();
    const ancora = hash && hash !== "#" ? hash.replace(/^#/, "") : hashPadrao;
    return <Navigate to={{ pathname: para, search, hash: ancora || undefined }} replace />;
}

function HashList({ hash = "list", children }) {
    const loc = useLocation();
    if (!loc.hash || loc.hash === "#") {
        return <Navigate to={{ pathname: loc.pathname, search: loc.search, hash }} replace />;
    }
    return children;
}

function RedirectNotasEntrada() {
    const { search } = useLocation();
    return <Navigate to={{ pathname: "/notas_entrada", search, hash: "list" }} replace />;
}

function RedirectNotasEntradaId() {
    const { id } = useParams();
    return <Navigate to={`/notas_entrada/${id}`} replace />;
}

function LoaderPage() {
    return <Loader />;
}

const rotasMenu = [
    ...new Set(
        MENU.flatMap((grupo) =>
            grupo.itens
                .map((item) => item.rota)
                .filter((rota) => rota && !String(rota).startsWith("/relatorio/") && !["/", "/index", "/dashboard", "/detalhes_versao", "/home_agenda", "/integracoes", "/integracoes", "/integracoes/nova", "/ferramentas", "/ferramentas_geral", "/contatos", "/contatos#/", "/dashboard#/vendas", "/dashboard#/financas", "/dashboard#/estoque", "/dashboard#/expedicao", "/dashboard-financeiro", "/dados_conta", "/dados_usuario", "/clientes", "/produtos", "/produtos#list", "/produto_categorias", "/categorias-produtos", "/marcas", "/marcas#list", "/vendedores", "/vendedores#list", "/moveis", "/maquinas", "/embalagens", "/embalagens#list", "/servicos", "/servicos#list", "/localizacoes", "/ponto", "/ponto/registros", "/ponto/espelho", "/ponto/ajustes", "/ponto/relatorios", "/funcionarios", "/ferias", "/rescisoes", "/informes", "/rh-avisos", "/holerite", "/guias", "/rh-documentos", "/comissoes", "/painel-producao", "/ordens_producao", "/producao", "/rh", "/crm", "/loja", "/loja-admin", "/notas-entrada", "/notas_entrada", "/notas_entrada#list", "/conferencia-compra", "/entrada_de_mercadorias", "/servicos-tomados", "/servicos_tomados", "/servicos_tomados#/", "/pdv", "/promocoes", "/relatorio_produtos_lista_precos?reajustar_precos=1", "/pedido-venda", "/vendas", "/vendas#list", "/notas_fiscais", "/notas_fiscais#list", "/notas_fiscais_consumidor", "/notas_fiscais_consumidor#list", "/separacao", "/expedicao", "/expedicao/dashboard", "/devolucoes", "/contas-receber", "/contas-pagar", "/financeiro", "/caixa", "/balancete", "/balanco-patrimonial", "/cobranca-bancaria", "/minha-conta", "/configuracoes", "/preferencias_geral", "/configuracoes/juros-multa", "/auditoria", "/estoque", "/estoque/auditoria", "/estoque/dashboard", "/ordens-compra", "/pedidos_compra", "/pedidos_compra#list", "/relatorio_necessidade_compra", "/giro-estoque", "/giro_estoque", "/fci", "/fci#list", "/inventario", "/orcamentos", "/orcamentos#list", "/orcamentos_servicos", "/orcamentos_servicos#list", "/ordem_servicos", "/ordem_servicos#list", "/ordem_servicos/relatorio-tecnicos", "/ordem_producao", "/ordem_producao#list", "/painel_ordem_servicos", "/notas_servicos", "/notas_servicos#list", "/relatorios_servicos", "/relatorios_servicos#list", "/tecnicos", "/tecnicos#list", "/nfs", "/os", "/os/nova", "/nova-os", "/contratos", "/contratos#list", "/contratos_servicos", "/contratos_servicos#list"].includes(rota))
        )
    )
];

export default function AppRoutes() {
    return (
        <Suspense fallback={<LoaderPage />}>
            <Routes>
                <Route element={<LojaLayout />}>
                    <Route path="/" element={<LojaHome />} />
                    <Route path="/loja" element={<LojaHome />} />
                    <Route path="/c/:grupo" element={<LojaCatalogo />} />
                    <Route path="/busca" element={<LojaCatalogo />} />
                    <Route path="/produto/:id/:slug" element={<LojaProduto />} />
                    <Route path="/produto/:id" element={<LojaProduto />} />
                    <Route path="/carrinho" element={<LojaCarrinho />} />
                    <Route path="/checkout" element={<LojaCheckout />} />
                    <Route path="/conta" element={<LojaConta />} />
                    <Route path="/desejos" element={<LojaDesejos />} />
                    <Route path="/fale" element={<LojaFale />} />
                    <Route path="/p/:slug" element={<LojaPagina />} />
                </Route>

                <Route element={<PublicRoute />}>
                    <Route path="/login" element={<Login />} />
                    <Route path="/esqueci-senha" element={<ForgotPassword />} />
                </Route>

                <Route path="/m/:codigo" element={<MaquinaPublica />} />

                <Route element={<PrivateRoute />}>
                    <Route element={<AppLayout />}>
                        <Route path="/index" element={<Indice />} />
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/dashboard-financeiro" element={<Navigate to="/dashboard#/financas" replace />} />
                        <Route path="/detalhes_versao" element={<DetalhesVersao />} />
                        <Route path="/home_agenda" element={<Agenda />} />
                        <Route path="/agenda" element={<Navigate to="/home_agenda" replace />} />
                        <Route path="/integracoes" element={<Integracoes />} />
                        <Route path="/integracoes/nova" element={<Integracoes />} />
                        <Route path="/integracoes/:id" element={<IntegracaoEditar />} />
                        <Route path="/contatos" element={<ClientesFornecedores />} />
                        <Route path="/contatos/novo" element={<Navigate to="/contatos#/add" replace />} />
                        <Route path="/contatos/:id" element={<ContatoRedirect />} />
                        <Route path="/produtos" element={<HashList><Produtos /></HashList>} />
                        <Route path="/produto_categorias" element={<Categorias />} />
                        <Route path="/categorias-produtos" element={<Navigate to="/produto_categorias" replace />} />
                        <Route path="/marcas" element={<HashList><Marcas /></HashList>} />
                        <Route path="/vendedores" element={<HashList><Vendedores /></HashList>} />
                        <Route path="/moveis" element={<Moveis />} />
                        <Route path="/moveis/novo" element={<MovelForm />} />
                        <Route path="/moveis/:id" element={<MovelForm />} />
                        <Route path="/maquinas" element={<Maquinas />} />
                        <Route path="/embalagens" element={<HashList><Embalagens /></HashList>} />
                        <Route path="/servicos" element={<HashList><ServicosCadastro /></HashList>} />
                        <Route path="/clientes" element={<Navigate to="/contatos#/" replace />} />
                        <Route path="/clientes/novo" element={<Navigate to="/contatos#/add" replace />} />
                        <Route path="/clientes/:id" element={<ContatoRedirect />} />
                        <Route path="/ponto" element={<Ponto />} />
                        <Route path="/ponto/registros" element={<Ponto />} />
                        <Route path="/ponto/espelho" element={<Ponto />} />
                        <Route path="/ponto/ajustes" element={<Ponto />} />
                        <Route path="/ponto/relatorios" element={<Ponto />} />
                        <Route path="/funcionarios" element={<Funcionarios />} />
                        <Route path="/funcionarios/:id" element={<FuncionarioFicha />} />
                        <Route path="/ferias" element={<Ferias />} />
                        <Route path="/rescisoes" element={<RhFolha />} />
                        <Route path="/informes" element={<InformesRendimentos />} />
                        <Route path="/rh-avisos" element={<RhFolha />} />
                        <Route path="/holerite" element={<RhFolha />} />
                        <Route path="/guias" element={<RhFolha />} />
                        <Route path="/rh-documentos" element={<RhFolha />} />
                        <Route path="/comissoes" element={<Comissoes />} />
                        <Route path="/comissoes/:id" element={<Comissoes />} />
                        <Route path="/rh" element={<RhHub />} />
                        <Route path="/rh/solicitacao" element={<RhSolicitacao />} />
                        <Route path="/rh/cadastro/:tipo" element={<RhCadastro />} />
                        <Route path="/rh/:acao" element={<RhMovimento />} />
                        <Route path="/painel_ordem_servicos" element={<PainelProducao />} />
                        <Route path="/painel-producao" element={<Navigate to="/painel_ordem_servicos" replace />} />
                        <Route path="/ordem_producao" element={<HashList><OrdensProducao /></HashList>} />
                        <Route path="/ordem_producao/grafica" element={<ProducaoGrafica />} />
                        <Route path="/ordens_producao" element={<HashList><OrdensProducao /></HashList>} />
                        <Route path="/ordens_producao/grafica" element={<Navigate to="/ordem_producao/grafica" replace />} />
                        <Route path="/producao" element={<Navigate to="/ordem_producao#list" replace />} />
                        <Route path="/ordem_servicos/exportar" element={<ExportadorOS />} />
                        <Route path="/exportacao_ordens_servico" element={<ExportadorOS />} />
                        <Route path="/ordem_servicos/relatorio-tecnicos" element={<RelatorioTecnicos />} />
                        <Route path="/relatorios_sistema" element={<RelatoriosSistema />} />
                        <Route path="/relatorios_servicos" element={<RelatoriosServicos />} />
                        <Route path="/relatorio_contrato_inicio_termino" element={<RelatorioServicoRunner />} />
                        <Route path="/relatorio_contrato_inicio_termino_agrupado_mes" element={<RelatorioServicoRunner />} />
                        <Route path="/relatorio_notas_fiscais_servico" element={<RelatorioServicoRunner />} />
                        <Route path="/relatorio_ordens_servico" element={<RelatorioServicoRunner />} />
                        <Route path="/relatorio/cadastros" element={<RelatoriosCadastros />} />
                        <Route path="/relatorio/cadastros/:codigo" element={<RelatoriosCadastros />} />
                        <Route path="/relatorio/:grupo" element={<RelatorioGrupo />} />
                        <Route path="/tecnicos" element={<Tecnicos />} />
                        <Route path="/notas_servico" element={<HashList><NotasServico /></HashList>} />
                        <Route path="/notas_servicos" element={<RedirectPreservando para="/notas_servico" hashPadrao="list" />} />
                        <Route path="/nfs" element={<Navigate to="/notas_servico#list" replace />} />
                        <Route path="/exportar_ordens_servico" element={<Navigate to="/exportacao_ordens_servico" replace />} />
                        <Route path="/importador_ordem_servicos" element={<ImportadorOS />} />
                        <Route path="/ferramentas/importar/os" element={<Navigate to="/importador_ordem_servicos" replace />} />
                        <Route path="/orcamentos_servicos" element={<HashList><Orcamentos /></HashList>} />
                        <Route path="/orcamentos" element={<RedirectPreservando para="/orcamentos_servicos" hashPadrao="list" />} />
                        <Route path="/ordem_servicos" element={<HashList><OrdemServico /></HashList>} />
                        <Route path="/os" element={<Navigate to="/ordem_servicos" replace />} />
                        <Route path="/os/nova" element={<Navigate to="/ordem_servicos#add" replace />} />
                        <Route path="/os/:id" element={<OsRedirect />} />
                        <Route path="/nova-os" element={<Navigate to="/ordem_servicos#add" replace />} />
                        <Route path="/notas_entrada" element={<HashList><NotasEntrada /></HashList>} />
                        <Route path="/notas_entrada/nova" element={<NotaEntradaForm />} />
                        <Route path="/notas_entrada/:id" element={<NotaEntradaForm />} />
                        <Route path="/notas-entrada" element={<RedirectNotasEntrada />} />
                        <Route path="/notas-entrada/nova" element={<Navigate to="/notas_entrada/nova" replace />} />
                        <Route path="/notas-entrada/:id" element={<RedirectNotasEntradaId />} />
                        <Route path="/contratos" element={<HashList><ContratosServicos /></HashList>} />
                        <Route path="/contratos_servicos" element={<RedirectPreservando para="/contratos" hashPadrao="list" />} />
                        <Route path="/cobrancas" element={<HashList><Cobrancas /></HashList>} />
                        <Route path="/cobrancas_servicos" element={<RedirectPreservando para="/cobrancas" hashPadrao="list" />} />
                        <Route path="/entrada_de_mercadorias" element={<Modulo />} />
                        <Route path="/conferencia-compra" element={<Navigate to="/entrada_de_mercadorias" replace />} />
                        <Route path="/servicos_tomados" element={<HashList hash="/"><ServicosTomados /></HashList>} />
                        <Route path="/servicos-tomados" element={<Navigate to="/servicos_tomados#/" replace />} />
                        <Route path="/estoque" element={<ControleEstoque />} />
                        <Route path="/estoque/auditoria" element={<AuditoriaEstoque />} />
                        <Route path="/estoque/dashboard" element={<Navigate to="/dashboard#/estoque" replace />} />
                        <Route path="/pedidos_compra" element={<HashList><OrdensCompra /></HashList>} />
                        <Route path="/ordens-compra" element={<RedirectPedidosCompra />} />
                        <Route path="/relatorio_necessidade_compra" element={<NecessidadesCompra />} />
                        <Route path="/necessidades-compra" element={<Navigate to="/relatorio_necessidade_compra" replace />} />
                        <Route path="/giro_estoque" element={<GiroEstoque />} />
                        <Route path="/giro-estoque" element={<Navigate to="/giro_estoque" replace />} />
                        <Route path="/fci" element={<HashList><FCI /></HashList>} />
                        <Route path="/inventario" element={<Inventario />} />
                        <Route path="/localizacoes" element={<Localizacoes />} />
                        <Route path="/crm" element={<Crm />} />
                        <Route path="/perguntas-ecommerce" element={<Navigate to="/crm?aba=perguntas" replace />} />
                        <Route path="/pedido-ecommerce" element={<RedirectVendas />} />
                        <Route path="/loja-admin" element={<LojaPainel />} />
                        <Route path="/loja-admin/pedidos" element={<RedirectVendas />} />
                        <Route path="/loja-admin/pedido-novo" element={<PedidoVenda />} />
                        <Route path="/loja-admin/produtos" element={<Produtos />} />
                        <Route path="/loja-admin/produto-novo" element={<Produtos />} />
                        <Route path="/loja-admin/promocoes" element={<RedirectReajustePrecos />} />
                        <Route path="/loja-admin/nfe" element={<NfsOs />} />
                        <Route path="/loja-admin/:secao" element={<LojaAdmin />} />
                        <Route path="/pdv" element={<PDV />} />
                        <Route path="/promocoes" element={<RedirectReajustePrecos />} />
                        <Route path="/relatorio_produtos_lista_precos" element={<RelatorioListaPrecos />} />
                        <Route path="/relatorio_produtos_problemas_fiscais" element={<ProblemasFiscais />} />
                        <Route path="/precos_anuncio" element={<PrecosAnuncio />} />
                        <Route path="/relatorios_produtos_problemas_fiscais" element={<ProblemasFiscais />} />
                        <Route path="/produtos/reajuste" element={<RedirectReajustePrecos />} />
                        <Route path="/vendas" element={<PedidoVenda />} />
                        <Route path="/notas_fiscais" element={<HashList><NotaFiscal /></HashList>} />
                        <Route path="/nota-fiscal" element={<Navigate to="/notas_fiscais#list" replace />} />
                        <Route path="/nfce" element={<Navigate to="/notas_fiscais_consumidor#list" replace />} />
                        <Route path="/notas_fiscais_consumidor" element={<HashList><NotasFiscaisConsumidor /></HashList>} />
                        <Route path="/pedido-venda" element={<RedirectVendas />} />
                        <Route path="/pedidos" element={<RedirectVendas />} />
                        <Route path="/separacao" element={<Separacao />} />
                        <Route path="/separacao/:id" element={<Separacao />} />
                        <Route path="/expedicao/dashboard" element={<Navigate to="/dashboard#/expedicao" replace />} />
                        <Route path="/expedicao" element={<Expedicao />} />
                        <Route path="/devolucoes" element={<DevolucoesVenda />} />
                        <Route path="/contas-receber" element={<ContasReceber />} />
                        <Route path="/contas-pagar" element={<ContasPagar />} />
                        <Route path="/financeiro" element={<Caixa />} />
                        <Route path="/caixa" element={<Navigate to="/financeiro" replace />} />
                        <Route path="/balancete" element={<Balancete />} />
                        <Route path="/cobranca-bancaria" element={<CobrancaBancaria />} />
                        <Route path="/balanco-patrimonial" element={<BalancoPatrimonial />} />
                        <Route path="/dados_conta" element={<DadosConta />} />
                        <Route path="/minha-conta" element={<Navigate to="/dados_conta" replace />} />
                        <Route path="/empresa" element={<Empresa />} />
                        <Route path="/dados_usuario" element={<DadosUsuario />} />
                        <Route path="/usuarios_sistema" element={<UsuariosSistema />} />
                        <Route path="/configuracoes_servidor_email" element={<ServidorEmail />} />
                        <Route path="/parametros_envio_doc_geral" element={<EnvioDocumentos />} />
                        <Route path="/configuracoes_etiquetas" element={<HashList><EtiquetasConfig /></HashList>} />
                        <Route path="/configuracoes_agenda" element={<AgendaConfig />} />
                        <Route path="/preferencias_apagar_dados" element={<ApagarDados />} />
                        <Route path="/interface_usuario" element={<InterfaceUsuario />} />
                        <Route path="/configuracoes_notificacoes" element={<NotificacoesConfig />} />
                        <Route path="/configuracoes_print_node" element={<PrintNodeConfig />} />
                        <Route path="/multi_empresas" element={<MultiEmpresas />} />
                        <Route path="/sistema" element={<SistemaUnidade />} />
                        <Route path="/aplicativos_api" element={<AplicativosApi />} />
                        <Route path="/configuracoes_api_web_services" element={<TokenApi />} />
                        <Route path="/configuracoes_api" element={<ConfiguracoesApi />} />
                        <Route path="/configuracoes_webhooks_empresa" element={<WebhooksConfig />} />
                        <Route path="/preferencias_geral" element={<Configuracoes />} />
                        <Route path="/preferencias_cadastros" element={<Configuracoes />} />
                        <Route path="/preferencias_suprimentos" element={<Configuracoes />} />
                        <Route path="/preferencias_vendas" element={<Configuracoes />} />
                        <Route path="/preferencias_notas_fiscais" element={<Configuracoes />} />
                        <Route path="/preferencias_financeiro" element={<Configuracoes />} />
                        <Route path="/preferencias_servicos" element={<Configuracoes />} />
                        <Route path="/preferencias_ecommerce" element={<Configuracoes />} />
                        <Route path="/preferencias_tributacao" element={<Configuracoes />} />
                        <Route path="/configuracoes" element={<RedirectPreferencias />} />
                        <Route path="/configuracoes/juros-multa" element={<FinanceiroJuros />} />
                        <Route path="/auditoria" element={<Auditoria />} />
                        <Route path="/ferramentas_geral" element={<Ferramentas />} />
                        <Route path="/ferramentas" element={<RedirectFerramentas />} />
                        <Route path="/ferramentas/importar/gestor" element={<ImportadorGestor />} />
                        <Route path="/ferramentas/importar/:tipo" element={<Importador />} />
                        <Route path="/ferramentas/sintegra" element={<Sintegra />} />
                        <Route path="/ferramentas/anexos" element={<Anexos />} />
                        <Route path="/ferramentas/resumo-sincronizacoes" element={<ResumoSincronizacoes />} />
                        <Route path="/ferramentas/sincronizacoes-multiempresa" element={<SincronizacoesMultiempresa />} />
                        <Route path="/ferramentas/:pagina" element={<FerramentaLista />} />
                        {rotasMenu.map((rota) => {
                            const path = String(rota).split("#")[0].split("?")[0];
                            const hash = String(rota).split("#")[1];
                            return (
                                <Route
                                    key={path}
                                    path={path}
                                    element={hash ? <HashList hash={hash.replace(/^\//, "") || "list"}><Modulo /></HashList> : <Modulo />}
                                />
                            );
                        })}
                        <Route path="/403" element={<Forbidden />} />
                        <Route path="/404" element={<NotFound />} />
                    </Route>
                </Route>

                <Route element={<PrivateRoute />}>
                    <Route path="*" element={<Navigate to="/404" replace />} />
                </Route>
            </Routes>
        </Suspense>
    );
}
