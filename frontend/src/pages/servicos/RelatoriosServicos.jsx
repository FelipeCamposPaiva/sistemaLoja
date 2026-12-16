import { Navigate } from "react-router-dom";

/** Alias Olist: hub de relatórios de serviços é `/relatorios_sistema?id=6`. */
export default function RelatoriosServicos() {
    return <Navigate to="/relatorios_sistema?id=6" replace />;
}
