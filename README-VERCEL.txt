MAE FESTEIRA — DEPLOY VERCEL

ESTRUTURA
- index.html está na RAIZ do projeto.
- css/, js/ e images/ também estão na raiz.
- api/capi.js é a função serverless que substitui o antigo capi.php.

CONFIGURAÇÃO NA VERCEL
1. Envie a pasta extraída deste ZIP como projeto (ou conecte-a ao Git).
2. Framework Preset: Other.
3. Build Command: deixe vazio (não há etapa de build).
4. Output Directory: . (raiz do projeto).
5. Install Command: deixe vazio.
6. Em Project Settings > Environment Variables, crie:
   META_CAPI_ACCESS_TOKEN = [cole o token CAPI atual como valor secreto]
   META_PIXEL_ID = 1825865638678623
7. Marque Production (e Preview, se for testar em Preview), salve e faça um novo deploy.

IMPORTANTE
- O token não está gravado neste ZIP nem no JavaScript público.
- O frontend continua disparando o Pixel no navegador; a função /api/capi envia os eventos server-side.
- Não envie .htaccess nem capi.php para a Vercel; eles pertencem a hospedagem Apache/PHP e não são usados neste projeto.
- Eventos CAPI permitidos: PageView, ViewContent e InitiateCheckout.
- Preços rastreados: Básico 9.99, Upgrade 14.90, Premium 19.90 BRL.

CHECKLIST APÓS PUBLICAR
- Abrir a URL raiz e confirmar que a página aparece.
- Abrir DevTools > Network e conferir js/app.js, fonts/dmsans.woff2 e images/hero-poster.webp com status 200.
- Conferir imagens em /images/ com status 200.
- Fazer um teste controlado e verificar /api/capi com status 200 após configurar o token.
- Conferir os eventos no Gerenciador de Eventos da Meta.


INTEGRACAO META PARAMETER BUILDER (ATUALIZADA)
- O projeto instala o SDK server-side oficial `capi-param-builder-nodejs` 1.3.2 via package.json.
- O navegador carrega o SDK oficial `meta-capi-param-builder-clientjs` 1.3.3 via jsDelivr, com fallback para unpkg na mesma versão.
- O JavaScript do navegador coleta cedo `_fbp`, `_fbc` e `_fbi` (IP), mantendo os cookies para os eventos seguintes. O coletor tenta IPv6 primeiro e IPv4 como fallback, conforme o guia da Meta.
- A função `api/capi.js` usa `processRequestFromContext(req)` (API recomendada; não usa a antiga `processRequest`) para recuperar cookies, IP, URL de origem e referenciador.
- `fbc` e `fbp` são encaminhados sem alterar maiúsculas/minúsculas; `client_ip_address` não é hasheado.
- O endpoint agora mantém arrays válidos em `custom_data`, incluindo `content_ids`, e suporta `customer_info` opcional com normalização/hash SHA-256 pelo SDK oficial.

VARIAVEIS DE AMBIENTE VERCEL
- META_CAPI_ACCESS_TOKEN = token secreto atual da Conversions API.
- META_PIXEL_ID = 1825865638678623 (ID do Meta Pixel que recebe os eventos CAPI; não é o ID do Pixel UTMify).
- META_COOKIE_DOMAIN = domínio raiz exato do site (recomendado, por exemplo `seudominio.com.br`). Se o site usar mais de um domínio, use META_COOKIE_DOMAINS com domínios separados por vírgula.
- META_GRAPH_API_VERSION = opcional; padrão atual deste projeto: v27.0.
- META_CAPI_TEST_EVENT_CODE = opcional e temporária; use o código da aba Testar Eventos na Meta somente durante validações e remova depois para os eventos voltarem ao fluxo de produção.

IMPORTANTE SOBRE A QUALIDADE DO MATCH
- A landing page atualmente dispara PageView, ViewContent e InitiateCheckout. A compra é finalizada em checkout externo, portanto este site não consegue confirmar Purchase nem obter e-mail/telefone do comprador por conta própria.
- O código está preparado para normalizar/hashear campos recebidos em `customer_info`, mas não inventa nem coleta dados pessoais inexistentes. Para elevar a correspondência com e-mail/telefone e registrar Purchase, será necessário integrar os dados e o webhook/postback do checkout após a compra, de forma segura.
- O SDK no navegador usa `api64.ipify.org` e, em fallback, `api.ipify.org` para obter IP conforme o exemplo da documentação da Meta. Isso é uma chamada a um serviço externo de IP.
- A documentação/demo oficial da Meta avisa para obter consentimento de cookies antes de executar `processAndCollectAllParams`, pois o SDK grava cookies. Não encontrei um CMP/banner de consentimento nos arquivos enviados; conecte a inicialização do rastreamento ao mecanismo de consentimento do site antes de colocar em produção, conforme a política de privacidade aplicável.

DEPLOY
- Envie package.json junto com index.html, api/, js/, css/ e images/. A Vercel deverá instalar a dependência automaticamente no próximo deploy.
- Depois do deploy, valide no Gerenciador de Eventos usando um código de teste da Meta e confira se o Pixel e a CAPI recebem o mesmo event_id para cada evento.
