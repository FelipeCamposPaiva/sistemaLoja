import { ehPessoaFisica } from "../../constants/contatos";
import { unidadeAtual } from "../../constants/empresas";

function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    }[ch]));
}

function texto(valor) {
    const limpo = String(valor ?? "").trim();
    return limpo ? escapar(limpo) : "—";
}

function dataBr(valor) {
    const bruto = String(valor || "").trim();
    if (!bruto) {
        return "";
    }
    const iso = bruto.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
        return `${iso[3]}/${iso[2]}/${iso[1]}`;
    }
    const br = bruto.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (br) {
        return `${br[1]}/${br[2]}/${br[3]}`;
    }
    const data = new Date(bruto);
    if (Number.isNaN(data.getTime())) {
        return bruto;
    }
    const p = (n) => String(n).padStart(2, "0");
    return `${p(data.getDate())}/${p(data.getMonth() + 1)}/${data.getFullYear()}`;
}

function fotoSegura(valor) {
    const fonte = String(valor || "").trim();
    if (fonte.startsWith("data:image/") || /^https?:\/\//i.test(fonte)) {
        return fonte;
    }
    return "";
}

function caixa(marcado, rotulo) {
    return `<span class="opcao"><i class="${marcado ? "on" : ""}"></i>${escapar(rotulo)}</span>`;
}

function campo(rotulo, valor, classe = "") {
    return `<div class="campo ${classe}"><span>${rotulo}</span><b>${texto(valor)}</b></div>`;
}

function pessoasHtml(contato) {
    const pessoas = Array.isArray(contato.pessoasContato) ? contato.pessoasContato : [];
    const linhas = (pessoas.length ? pessoas : [{}]).map((pessoa) => `
        <tr>
            <td>${texto(pessoa.nome)}</td>
            <td>${texto(pessoa.setor)}</td>
            <td>${texto(pessoa.email)}</td>
            <td>${texto(pessoa.telefone)}</td>
            <td>${texto(pessoa.ramal)}</td>
        </tr>`).join("");
    return linhas;
}

export function imprimirFichaCadastral(contato) {
    if (!contato) {
        return false;
    }
    const janela = window.open("", "_blank");
    if (!janela) {
        return false;
    }
    const loja = unidadeAtual();
    const fisica = ehPessoaFisica(contato.tipoPessoa);
    const ativo = contato.excluido ? false : contato.ativo !== false;
    const codigo = contato.tinyId || contato.id || "";
    const nascimento = fisica ? dataBr(contato.nascimento) : dataBr(contato.fundacao || contato.nascimento);
    const foto = fotoSegura(contato.foto);
    const cadastro = dataBr(contato.dataCadastro);
    const documento = contato.cpfCnpj || "";
    const fotoHtml = foto
        ? `<img src="${escapar(foto)}" alt="Foto do cadastro" />`
        : `<p>Cole uma foto recente 3 × 4 cm ou insira a imagem digital no cadastro.</p>`;

    janela.document.open();
    janela.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Ficha cadastral — ${escapar(contato.nome || "Contato")}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #1a1a1a; font: 11px Arial, Helvetica, sans-serif; }
  h1, h2, p { margin: 0; }
  .pagina { break-after: page; }
  .pagina:last-child { break-after: auto; }
  .faixa { display: flex; justify-content: space-between; color: #777; font-size: 9px; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 8px; }
  .topo { display: flex; justify-content: space-between; gap: 16px; align-items: stretch; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #111; }
  .marca { display: flex; gap: 10px; align-items: center; }
  .selo { width: 42px; height: 42px; border-radius: 8px; background: #111; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; }
  .marca strong { display: block; font-size: 13px; letter-spacing: 0.08em; }
  .marca small { color: #555; }
  h1 { font-size: 16px; letter-spacing: 0.04em; }
  .identidade { width: 180px; min-height: 58px; border: 1px dashed #bbb; padding: 6px 8px; text-align: right; }
  .identidade span { display: block; font-size: 8px; letter-spacing: 0.08em; color: #888; }
  .identidade b { display: block; margin-top: 4px; font-size: 11px; }
  section { margin-bottom: 8px; }
  h2 { font-size: 10px; letter-spacing: 0.08em; background: #f2f2f2; padding: 4px 6px; border: 1px solid #ddd; border-bottom: 0; }
  .grade { display: grid; gap: 0; border: 1px solid #ddd; border-top: 0; }
  .g4 { grid-template-columns: 1.4fr 1.4fr 0.7fr 0.8fr; }
  .g3 { grid-template-columns: 1fr 1fr 1fr; }
  .g2 { grid-template-columns: 1fr 1fr; }
  .campo { min-height: 34px; padding: 4px 6px 5px; border-top: 1px solid #eee; border-right: 1px solid #eee; }
  .campo:last-child { border-right: 0; }
  .campo span { display: block; font-size: 8px; letter-spacing: 0.05em; color: #777; text-transform: uppercase; }
  .campo b { display: block; margin-top: 2px; font-size: 12px; font-weight: 700; min-height: 14px; }
  .opcao { display: inline-flex; align-items: center; gap: 5px; margin-right: 12px; font-size: 12px; font-weight: 700; }
  .opcao i { width: 11px; height: 11px; border: 1.5px solid #111; display: inline-block; position: relative; }
  .opcao i.on::after { content: ""; position: absolute; inset: 2px; background: #111; }
  table { width: 100%; border-collapse: collapse; border: 1px solid #ddd; border-top: 0; }
  th, td { padding: 5px 6px; text-align: left; border-top: 1px solid #eee; border-right: 1px solid #eee; vertical-align: top; }
  th { font-size: 8px; letter-spacing: 0.05em; color: #777; font-weight: 700; background: #fafafa; }
  .obs b { min-height: 42px; white-space: pre-wrap; }
  .rodape { margin-top: 8px; color: #888; font-size: 9px; }
  .termo { display: grid; grid-template-columns: 118px 1fr; gap: 12px; margin: 8px 0 10px; }
  .foto { width: 118px; height: 148px; border: 1px dashed #999; display: flex; align-items: center; justify-content: center; text-align: center; color: #777; font-size: 9px; padding: 6px; overflow: hidden; }
  .foto img { width: 100%; height: 100%; object-fit: cover; }
  .bloco { margin: 0 0 8px; }
  .bloco h3 { margin: 0 0 3px; font-size: 11px; }
  .bloco p { font-size: 10.5px; line-height: 1.35; }
  .linha { margin-top: 8px; border-bottom: 1px solid #111; min-height: 18px; }
  .assinaturas { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 16px; }
  .assinaturas .risco { margin-top: 28px; border-top: 1px solid #111; padding-top: 4px; font-size: 10px; }
  .checks { margin: 6px 0; }
</style>
</head>
<body>
  <section class="pagina">
    <div class="faixa"><span>Ficha cadastral de contatos</span><span>Página 1</span></div>
    <header class="topo">
      <div class="marca">
        <span class="selo">T</span>
        <div>
          <strong>TEM DE TUDO</strong>
          <small>${escapar(loja.razao || loja.nome || "")}</small>
          <h1>FICHA CADASTRAL DE CONTATOS</h1>
        </div>
      </div>
      <div class="identidade">
        <span>Identidade visual do sistema</span>
        <b>${escapar(loja.nome || "Tem de Tudo")}</b>
        <small>${escapar(loja.cnpj || "")}</small>
      </div>
    </header>

    <section>
      <h2>Identificação</h2>
      <div class="grade g3">
        ${campo("Nome / razão social", contato.nome)}
        ${campo("Nome fantasia", contato.fantasia)}
        ${campo("Código", codigo)}
      </div>
      <div class="grade g3">
        <div class="campo"><span>Tipo de pessoa</span><b>${caixa(fisica, "Física")}${caixa(!fisica, "Jurídica")}</b></div>
        ${campo("CPF / CNPJ", documento)}
        <div class="campo"><span>Status</span><b>${caixa(ativo, "Ativo")}${caixa(!ativo, "Inativo")}</b></div>
      </div>
      <div class="grade g3">
        ${campo("RG / documento", contato.rg)}
        ${campo("Inscrição estadual", contato.ie)}
        ${campo("Inscrição municipal", contato.inscricaoMunicipal)}
      </div>
    </section>

    <section>
      <h2>Endereço</h2>
      <div class="grade g4">
        ${campo("CEP", contato.cep)}
        ${campo("Logradouro", contato.endereco)}
        ${campo("Número", contato.numero)}
        ${campo("Complemento", contato.complemento)}
      </div>
      <div class="grade g4">
        ${campo("Bairro", contato.bairro)}
        ${campo("Cidade", contato.municipio || contato.cidade)}
        ${campo("UF", contato.uf)}
        ${campo("País", "Brasil")}
      </div>
    </section>

    <section>
      <h2>Canais de contato</h2>
      <div class="grade g3">
        ${campo("Telefone principal", contato.telefone || contato.celular)}
        ${campo("Celular / WhatsApp", contato.celular)}
        ${campo("Fax", contato.fax || contato.telefone2)}
      </div>
      <div class="grade g3">
        ${campo("E-mail principal", contato.email)}
        ${campo("E-mail para NF-e", contato.emailNfe)}
        ${campo("Site", contato.website)}
      </div>
    </section>

    <section>
      <h2>Pessoas para contato</h2>
      <table>
        <thead><tr><th>Nome</th><th>Setor / cargo</th><th>E-mail</th><th>Telefone</th><th>Ramal</th></tr></thead>
        <tbody>${pessoasHtml(contato)}</tbody>
      </table>
    </section>

    <section>
      <h2>Dados complementares</h2>
      <div class="grade g4">
        ${campo("Profissão / atividade", contato.profissao || contato.segmento)}
        ${campo("Data de nascimento / fundação", nascimento)}
        ${campo("Estado civil", contato.estadoCivil)}
        ${campo("Naturalidade", contato.naturalidade)}
      </div>
      <div class="grade g4">
        ${campo("Sexo", contato.sexo)}
        ${campo("Nome do pai", contato.nomePai)}
        ${campo("CPF do pai", contato.cpfPai)}
        ${campo("Responsável / vendedor", contato.vendedor)}
        ${campo("Condição de compra", contato.condicaoCompra)}
      </div>
      <div class="grade g3">
        ${campo("Nome da mãe", contato.nomeMae)}
        ${campo("CPF da mãe", contato.cpfMae)}
        ${campo("Origem do cadastro", contato.tinyId ? "Tiny / Olist" : "ERP")}
      </div>
    </section>

    <section>
      <h2>Controle do cadastro</h2>
      <div class="grade g3">
        ${campo("Fechamento da fatura", dataBr(contato.fechamentoFatura))}
        ${campo("Data do cadastro", cadastro)}
        ${campo("Última atualização", dataBr(contato.atualizadoEm || contato.updatedAt || ""))}
        ${campo("Cadastrado por", "ERP Tem de Tudo")}
      </div>
    </section>

    <section>
      <h2>Observações</h2>
      <div class="grade"><div class="campo obs"><span>Observações</span><b>${texto(
        Array.isArray(contato.historicoObservacoes) && contato.historicoObservacoes.length
            ? contato.historicoObservacoes.map((item) => item.texto).join("\n")
            : contato.observacoes
    )}</b></div></div>
    </section>
    <p class="rodape">Documento gerado pelo ERP · Confira os dados antes de concluir o cadastro.</p>
  </section>

  <section class="pagina">
    <div class="faixa"><span>Ficha cadastral de contatos · Termos</span><span>Página 2</span></div>
    <header class="topo">
      <div>
        <h1>TERMOS, FOTO E ASSINATURA</h1>
        <small>Condições cadastrais · Identificação · Autorização</small>
      </div>
      <div class="identidade">
        <span>Cadastro</span>
        <b>${escapar(contato.nome || "")}</b>
        <small>${escapar(documento)}</small>
      </div>
    </header>

    <h2>Identificação da pessoa autorizada</h2>
    <div class="termo">
      <div class="foto">${fotoHtml}</div>
      <div>
        ${campo("Nome completo", "")}
        ${campo("CPF / documento", "")}
        ${campo("Telefone / WhatsApp", "")}
        ${campo("Vínculo com o titular", "")}
      </div>
    </div>

    <div class="bloco">
      <h3>1. Declaração de veracidade</h3>
      <p>Declaro que as informações fornecidas nesta ficha são verdadeiras e atuais. Comprometo-me a comunicar alterações relevantes nos dados cadastrais, de contato ou de representação.</p>
    </div>
    <div class="bloco">
      <h3>2. Atualização e comunicações</h3>
      <p>Autorizo a empresa a utilizar os dados de contato informados para tratar de assuntos relacionados ao cadastro, pedidos, compras, cobranças, documentos fiscais e atendimento, conforme a legislação aplicável de proteção de dados.</p>
    </div>
    <div class="bloco">
      <h3>3. Autorização de terceiro para realizar compras</h3>
      <p>Eu, titular/representante do cadastro identificado na primeira página, autorizo a pessoa identificada acima a realizar compras e solicitar pedidos em meu nome, sem necessidade de autorização prévia para cada compra, observadas eventuais condições ou limites registrados abaixo.</p>
      <div class="linha"></div>
      <p class="rodape">Limite ou condições especiais (se houver)</p>
      <p>O titular declara estar ciente de que será notificado sobre as compras realizadas pela pessoa autorizada, por meio dos canais de contato cadastrados. É responsabilidade do titular manter esses canais atualizados e comunicar formalmente a revogação desta autorização. A revogação produzirá efeitos após o recebimento e registro pela empresa.</p>
      <p>A autorização não dispensa a identificação da pessoa autorizada no momento da compra nem afasta os procedimentos comerciais e de segurança da empresa.</p>
    </div>
    <div class="bloco">
      <h3>4. Assinatura eletrônica GOV.BR</h3>
      <p>Quando este documento for assinado eletronicamente pela plataforma GOV.BR, anexe ou mantenha o arquivo PDF assinado digitalmente junto ao cadastro. O campo abaixo serve para registrar a conferência; ele não substitui a assinatura eletrônica nem comprova, por si só, que o documento foi assinado.</p>
      <div class="checks">${caixa(false, "PDF assinado eletronicamente pelo GOV.BR")} ${caixa(false, "Assinatura conferida")}</div>
      <p>Data da assinatura: ____ / ____ / ______ &nbsp;&nbsp; Conferido por: __________________________</p>
      <p>Nome do arquivo / referência do documento assinado:</p>
      <div class="linha"></div>
    </div>
    <div class="bloco">
      <h3>5. Ciência e assinaturas manuscritas (se aplicável)</h3>
      <p>Ao assinar, declaro que li e compreendi os termos acima e que a autorização de compras foi concedida de forma livre e consciente.</p>
      <div class="assinaturas">
        <div>
          <div class="risco">Assinatura do titular / representante<br />Nome: ______________________________<br />Data: ____ / ____ / ______</div>
        </div>
        <div>
          <div class="risco">Assinatura da pessoa autorizada<br />Nome: ______________________________<br />Data: ____ / ____ / ______</div>
        </div>
      </div>
    </div>
    <p class="rodape">Modelo para revisão interna antes da adoção. Validar os termos conforme os procedimentos comerciais e orientação jurídica.</p>
  </section>
</body>
</html>`);
    janela.document.close();
    const imprimir = () => {
        janela.focus();
        janela.print();
    };
    if (janela.document.readyState === "complete") {
        setTimeout(imprimir, 200);
    } else {
        janela.onload = imprimir;
    }
    return true;
}
