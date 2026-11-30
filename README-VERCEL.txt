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
- Abrir DevTools > Network e conferir js/index-CB9zrCVA.js com status 200.
- Conferir imagens em /images/ com status 200.
- Fazer um teste controlado e verificar /api/capi com status 200 após configurar o token.
- Conferir os eventos no Gerenciador de Eventos da Meta.
