package com.temdetudo.erp.service;

import com.temdetudo.erp.config.DadosApagados;
import com.temdetudo.erp.entity.Perfil;
import com.temdetudo.erp.entity.Usuario;
import com.temdetudo.erp.security.UsuarioAtual;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class ApagarDadosService {

    public static final String CONFIRMACAO = "APAGAR TUDO";

    private static final Set<String> MANTER = Set.of(
            "usuarios",
            "sistema_estado",
            "flyway_schema_history"
    );

    private static final Pattern NOME_TABELA = Pattern.compile("[A-Za-z0-9_]+");

    private final DataSource dataSource;
    private final Path uploads;

    public ApagarDadosService(
            DataSource dataSource,
            @Value("${erp.uploads.dir:uploads}") String uploadsDir
    ) {
        this.dataSource = dataSource;
        this.uploads = Path.of(uploadsDir).toAbsolutePath().normalize();
    }

    public Map<String, Object> apagar(String confirmacao) {
        if (!CONFIRMACAO.equals(confirmacao == null ? "" : confirmacao.trim())) {
            throw new IllegalArgumentException("Digite APAGAR TUDO para confirmar.");
        }
        Usuario atual = UsuarioAtual.obter().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.FORBIDDEN, "Sessão sem permissão para apagar os dados."));
        if (atual.getPerfil() != Perfil.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Somente o administrador pode apagar os dados.");
        }

        List<String> tabelas = new ArrayList<>();
        int arquivos = 0;
        try (Connection conexao = dataSource.getConnection()) {
            boolean auto = conexao.getAutoCommit();
            conexao.setAutoCommit(true);
            try (Statement stmt = conexao.createStatement()) {
                stmt.execute("""
                        CREATE TABLE IF NOT EXISTS sistema_estado (
                          id INT NOT NULL,
                          dados_apagados TINYINT(1) NOT NULL DEFAULT 0,
                          apagado_em DATETIME DEFAULT NULL,
                          PRIMARY KEY (id)
                        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                        """);
                stmt.execute("""
                        INSERT INTO sistema_estado (id, dados_apagados, apagado_em)
                        VALUES (1, 1, NOW())
                        ON DUPLICATE KEY UPDATE dados_apagados = 1, apagado_em = NOW()
                        """);
                tabelas.addAll(listarTabelas(stmt));
                stmt.execute("SET FOREIGN_KEY_CHECKS = 0");
                try {
                    for (String tabela : tabelas) {
                        stmt.execute("DELETE FROM `" + tabela + "`");
                        try {
                            stmt.execute("ALTER TABLE `" + tabela + "` AUTO_INCREMENT = 1");
                        } catch (SQLException ignored) {
                            /* tabela sem auto incremento */
                        }
                    }
                } finally {
                    stmt.execute("SET FOREIGN_KEY_CHECKS = 1");
                }
            } finally {
                conexao.setAutoCommit(auto);
            }
        } catch (SQLException ex) {
            throw new IllegalStateException("Não foi possível apagar os dados do banco.");
        }

        arquivos = apagarArquivos();

        Map<String, Object> saida = new LinkedHashMap<>();
        saida.put("mensagem", "Todos os dados cadastrados foram apagados.");
        saida.put("tabelas", tabelas.size());
        saida.put("arquivos", arquivos);
        return saida;
    }

    public Map<String, Object> estado() {
        boolean apagado = false;
        try (Connection conexao = dataSource.getConnection()) {
            apagado = DadosApagados.marcado(conexao);
        } catch (SQLException ignored) {
            apagado = false;
        }
        return Map.of("dadosApagados", apagado);
    }

    private List<String> listarTabelas(Statement stmt) throws SQLException {
        List<String> tabelas = new ArrayList<>();
        try (ResultSet rs = stmt.executeQuery("""
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = DATABASE()
                  AND table_type = 'BASE TABLE'
                ORDER BY table_name
                """)) {
            while (rs.next()) {
                String nome = rs.getString(1);
                if (nome == null) {
                    continue;
                }
                String chave = nome.toLowerCase(Locale.ROOT);
                if (MANTER.contains(chave) || !NOME_TABELA.matcher(nome).matches()) {
                    continue;
                }
                tabelas.add(nome);
            }
        }
        return tabelas;
    }

    private int apagarArquivos() {
        if (!Files.isDirectory(uploads)) {
            return 0;
        }
        int[] total = {0};
        try (var filhos = Files.list(uploads)) {
            filhos.forEach(filho -> total[0] += apagarRecursivo(filho));
        } catch (Exception ignored) {
            return total[0];
        }
        return total[0];
    }

    private int apagarRecursivo(Path caminho) {
        int total = 0;
        if (Files.isDirectory(caminho)) {
            try (var filhos = Files.list(caminho)) {
                for (Path filho : filhos.toList()) {
                    total += apagarRecursivo(filho);
                }
            } catch (Exception ignored) {
                return total;
            }
            try {
                Files.deleteIfExists(caminho);
            } catch (Exception ignored) {
                /* pasta ainda em uso */
            }
            return total;
        }
        try {
            if (Files.deleteIfExists(caminho)) {
                return 1;
            }
        } catch (Exception ignored) {
            /* arquivo em uso */
        }
        return 0;
    }
}
