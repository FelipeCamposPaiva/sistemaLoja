package com.temdetudo.erp.config;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;

public final class DadosApagados {

    private DadosApagados() {
    }

    public static boolean marcado(Connection conexao) {
        try (Statement stmt = conexao.createStatement();
             ResultSet rs = stmt.executeQuery(
                     "SELECT dados_apagados FROM sistema_estado WHERE id = 1")) {
            return rs.next() && rs.getInt(1) == 1;
        } catch (Exception ex) {
            return false;
        }
    }
}
