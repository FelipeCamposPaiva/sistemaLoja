package com.temdetudo.erp.fiscal;

import com.fincatto.documentofiscal.DFAmbiente;
import com.fincatto.documentofiscal.DFUnidadeFederativa;
import com.fincatto.documentofiscal.nfe.NFeConfig;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.KeyStoreException;
import java.security.NoSuchAlgorithmException;
import java.security.cert.CertificateException;

/**
 * Configuração NF-e/NFC-e apontando para o A1 e a cadeia SEFAZ locais.
 */
public class TemDeTudoNFeConfig extends NFeConfig {

    private final Path certificadoPath;
    private final String certificadoSenha;
    private final Path cadeiaPath;
    private final String cadeiaSenha;
    private final DFUnidadeFederativa uf;
    private final DFAmbiente ambiente;

    private KeyStore keyStoreCertificado;
    private KeyStore keyStoreCadeia;

    public TemDeTudoNFeConfig(
            Path certificadoPath,
            String certificadoSenha,
            Path cadeiaPath,
            String cadeiaSenha,
            DFUnidadeFederativa uf,
            DFAmbiente ambiente
    ) {
        this.certificadoPath = certificadoPath;
        this.certificadoSenha = certificadoSenha == null ? "" : certificadoSenha;
        this.cadeiaPath = cadeiaPath;
        this.cadeiaSenha = cadeiaSenha == null ? "changeit" : cadeiaSenha;
        this.uf = uf == null ? DFUnidadeFederativa.RJ : uf;
        this.ambiente = ambiente == null ? DFAmbiente.HOMOLOGACAO : ambiente;
    }

    @Override
    public DFUnidadeFederativa getCUF() {
        return uf;
    }

    @Override
    public DFAmbiente getAmbiente() {
        return ambiente;
    }

    @Override
    public String getCertificadoSenha() {
        return certificadoSenha;
    }

    @Override
    public String getCadeiaCertificadosSenha() {
        return cadeiaSenha;
    }

    @Override
    public KeyStore getCertificadoKeyStore() throws KeyStoreException {
        if (keyStoreCertificado == null) {
            keyStoreCertificado = carregar("PKCS12", certificadoPath, certificadoSenha);
        }
        return keyStoreCertificado;
    }

    @Override
    public KeyStore getCadeiaCertificadosKeyStore() throws KeyStoreException {
        if (keyStoreCadeia == null) {
            // DFCadeiaCertificados no JDK moderno grava PKCS12 (mesmo com extensão .jks).
            keyStoreCadeia = carregarFlexivel(cadeiaPath, cadeiaSenha, "PKCS12", "JKS");
        }
        return keyStoreCadeia;
    }

    private static KeyStore carregar(String tipo, Path arquivo, String senha) throws KeyStoreException {
        if (arquivo == null || !Files.isRegularFile(arquivo)) {
            throw new KeyStoreException("Arquivo ausente: " + arquivo);
        }
        KeyStore keyStore = KeyStore.getInstance(tipo);
        try (InputStream in = Files.newInputStream(arquivo)) {
            keyStore.load(in, senha == null ? new char[0] : senha.toCharArray());
            return keyStore;
        } catch (CertificateException | NoSuchAlgorithmException | IOException e) {
            throw new KeyStoreException("Falha ao carregar " + arquivo + ": " + e.getMessage(), e);
        }
    }

    private static KeyStore carregarFlexivel(Path arquivo, String senha, String... tipos) throws KeyStoreException {
        KeyStoreException ultimo = null;
        for (String tipo : tipos) {
            try {
                return carregar(tipo, arquivo, senha);
            } catch (KeyStoreException e) {
                ultimo = e;
            }
        }
        throw ultimo != null ? ultimo : new KeyStoreException("Falha ao carregar cadeia " + arquivo);
    }
}
