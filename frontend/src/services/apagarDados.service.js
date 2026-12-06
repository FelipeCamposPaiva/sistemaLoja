import api from "./api";

export async function apagarTodosOsDados(confirmacao) {
    const { data } = await api.post("/sistema/apagar-dados", { confirmacao }, { aviso: false });
    return data;
}
