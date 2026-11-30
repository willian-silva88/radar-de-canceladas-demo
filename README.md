# Radar de Canceladas

O cancelamento de uma NFS-e na prefeitura não atualiza automaticamente todas as outras bases. O Radar cruza três exportações e transforma os registros ainda localizados em uma fila de conferência, sem alterar nenhuma nota ou sistema.

## Como abrir

1. Extraia o ZIP e abra `index.html` no Chrome ou Edge. Não é preciso instalar nada, rodar um servidor ou acessar a internet.
2. Clique em **Carregar dados de exemplo**. O navegador lê três CSVs embutidos, calcula o radar e abre a fila de divergências.
3. Use os filtros, busque por `DEMO-005` ou abra a comparação na última coluna. Para voltar ao início do lote, carregue o exemplo de novo; para voltar à tela inicial, recarregue a página.

A amostra tem 16 cancelamentos fictícios: 8 localizados nos dois sistemas, 3 somente no A, 1 somente no B e 4 sem correspondência elegível. Só a amostra deve aparecer em material público.

## Entrada e regras

Cada registro da prefeitura representa uma nota já cancelada. O motor usa o **número normalizado da NFS-e + valor exato em centavos** nos dois cruzamentos. Não cruza só por valor, não usa dados fiscais de prestadores e não aplica tolerância monetária.

| Base | Colunas do CSV | Regra |
| --- | --- | --- |
| Prefeitura | `numero;valor;cancelamento` | Uma linha na saída por linha de entrada. Data de cancelamento em `AAAA-MM-DD`. |
| Sistema interno A | `numero;valor` | Qualquer linha com a mesma chave conta como localizada. |
| Sistema interno B | `numero;valor;situacao` | Só linhas em `CLASSIFICANDO` participam; espaços externos e caixa não importam. |

- **Número:** remove espaços e zeros iniciais, ignora diferença entre maiúsculas e minúsculas e mantém hífens. O ID fictício usa o prefixo `DEMO-`.
- **Valor:** leia `1.200,00`, `1200` e `R$ 1.200,00` como o mesmo valor. Um centavo de diferença não casa. Um campo vazio ou inválido rejeita o lote.
- **Classificação:** nos dois, só no A, só no B ou não localizada. Por exemplo, uma linha encerrada no B não vale como correspondência elegível. **Não localizada não significa baixada.**
- **Repetições:** chaves repetidas não multiplicam as linhas da prefeitura. A comparação alerta para confirmar o vínculo, pois número e valor sozinhos podem coincidir.

### Importação opcional

Clique em qualquer cartão de base, selecione os três CSVs de uma vez e clique em **Cruzar planilhas**. Use UTF-8, ponto e vírgula e os cabeçalhos da tabela (até 5 MB por arquivo). Bases vazias com cabeçalho são aceitas. A demo não lê XLSX diretamente, não exporta relatórios nem consulta a prefeitura ou os sistemas internos. Ao fechar ou recarregar a página, o painel perde o lote; não há persistência pela aplicação.

## O que roda no navegador

`index.html` e `styles.css` montam a tela. `app.js` lê as bases escolhidas ou a amostra de `amostra.js`, chama `motor.js` e atualiza o radar, a fila e a comparação. Não há bibliotecas, fontes remotas, CDN, rastreamento ou chamadas de rede. A direção visual de sala de controle usa o Mission IX-7 como referência.

Para testar o motor, rode `node --test motor.test.js` com Node.js 20 ou superior (só para desenvolvimento).

## Roteiro de vídeo (aprox. 1 minuto)

| Tempo | Ação na tela e fala sugerida |
| --- | --- |
| 00–10 s | Mostre a tela inicial. “A prefeitura cancelou a nota. Ela ainda aparece em alguma das bases internas?” |
| 10–25 s | Clique em **Carregar dados de exemplo**. “O Radar cruza três exportações locais. Nesta amostra, 12 das 16 canceladas aparecem em pelo menos um sistema.” |
| 25–42 s | Filtre **Em um** e abra `DEMO-005`. “O cruzamento usa número e valor. Aqui, a nota aparece em classificação no sistema B, mas não foi encontrada no A.” |
| 42–52 s | Abra **Não localizadas**. “Sem correspondência nessas bases não quer dizer que a baixa ocorreu.” |
| 52–60 s | Volte a **Divergências**. “Isso é uma fila de conferência, não uma baixa automática. Os dados são fictícios e o processamento é local.” |
