# APP PAULISTA

Portal de serviços municipais desenvolvido com React e Vite, com área administrativa em `/admin` e servidor Node.js para autenticação, conteúdo e imagens.

## Executar

Requer Node.js 22.12 ou superior. Na primeira execução:

```sh
npm install
npm run admin:setup
npm run dev
```

O site abre em `http://localhost:5173` e o painel em `http://localhost:5173/admin`. O comando `dev` inicia também a API na porta 5174. No PowerShell, use `npm.cmd` no lugar de `npm`.

Com `LDAP_URL` no `.env`, o `/admin` autentica no Active Directory: o usuário entra com a conta do AD e a senha local deixa de valer. Preencha `LDAP_BASE_DN` e uma conta de serviço (`LDAP_BIND_DN` e `LDAP_BIND_PASSWORD`) ou, sem conta de serviço, `LDAP_DOMAIN`. `LDAP_ALLOWED_GROUP` restringe o painel a um grupo, inclusive grupos aninhados. Os nomes das variáveis estão em `.env.example`. Reinicie o servidor depois de alterar o `.env`.

Sem `LDAP_URL`, o comando `admin:setup` cria o administrador `admin@paulista.pe.gov.br` e mostra uma senha aleatória uma única vez. Guarde essa senha e altere-a em **Alterar senha** no painel. Para personalizar o acesso inicial, configure `ADMIN_EMAIL` e `ADMIN_PASSWORD` em um arquivo `.env` antes de executar o comando. O comando não substitui um administrador existente.

O painel permite cadastrar, editar, excluir, ordenar, publicar e ocultar cards, notícias, eventos e campanhas, além de enviar imagens de até 4 MB. O catálogo mostra todos os serviços publicados em cards compactos. As categorias oficiais são Cidadão e Empresas; um serviço pode pertencer às duas. O painel também permite configurar os banners independentes do Hero para desktop e celular, com prévia, substituição e remoção. Os conteúdos publicados alimentam a página principal e a busca; outras abas consultam as mudanças ao ganhar foco e a cada minuto. Notícias e destaques sem itens publicados deixam de aparecer no site.

## Gerar a versão de produção

```sh
npm run build
npm start
```

O servidor entrega o site de `dist`, a API e a rota `/admin` em `http://localhost:5174`. Em produção, mantenha o processo Node.js ativo atrás do proxy do domínio. O painel requer esse servidor; hospedar apenas `dist` como arquivos estáticos não habilita a administração. Para HTTPS, defina `COOKIE_SECURE=true` no `.env`. `HOST`, `PORT` e `STORAGE_DIR` também podem ser configurados no `.env` (em desenvolvimento, a API deve permanecer na porta 5174 para corresponder ao proxy do Vite).

Os dados ficam em `storage/content.json`, as imagens enviadas em `storage/uploads/` e, apenas no modo local, o hash da senha em `storage/admin.json`. Essa pasta fica fora do Git e precisa permanecer em disco entre reinicializações e publicações. Faça backup da pasta `storage`. O conteúdo inicial está em `src/content/defaults.json`. A revisão `official-cidadao-empresas-2026-11-13` atualiza o catálogo das instalações existentes uma única vez, criando antes uma cópia em `storage/content.before-official-cidadao-empresas-2026-11-13.json`. Essa migração preserva notícias, campanhas e banners; reinicializações seguintes preservam as edições feitas no painel. A senha é conferida no Active Directory quando o LDAP está configurado, ou no servidor no modo local. A sessão usa cookie HttpOnly com duração de 8 horas. Com LDAP ativo, a troca de senha fica no Active Directory.

Para redefinir o acesso caso perca a senha, pare o servidor, execute `npm run admin:setup -- --reset` e inicie-o novamente. O comando mostra a nova senha. Para executar os testes da API, use `npm test`.

## Catálogo oficial

O levantamento inicial de 13/11/2026 está em [docs/servicos-oficiais-2026-11-13.json](docs/servicos-oficiais-2026-11-13.json), com fonte, seletores, nomes e endereços coletados na página oficial. Esse levantamento registrou 28 serviços distintos: 17 em **Cidadão** e 12 em **Empresas**, com **Portal de Licitações e Contratos** nas duas categorias. A seção Servidor não integra este catálogo.

As categorias são abas e accordions no portal e não têm URL própria; os campos de URL permanecem nulos. No app, elas filtram o catálogo por navegação interna. O levantamento registra a divergência do card Portal da Transparência entre desktop e mobile no portal: foi usado o endereço exibido na versão mobile, também presente no link que envolve o card desktop.

Todos os serviços publicados aparecem na grade, sem limite de quantidade. Os cards usam texto centralizado, borda azul lateral e sombra discreta. Os serviços individuais do Aprova mostram também a imagem da plataforma. A busca considera nomes, palavras cadastradas, secretaria e ambas as categorias, ignora acentos e permite rolar por todos os resultados. O cadastro exige uma categoria oficial e um destino válido.

## Serviços do Aprova e secretarias

Os cards genéricos Portal APROVA e Sistema APROVA foram substituídos pelos nove serviços solicitados, totalizando 35 cards no catálogo inicial atualizado. Todos aparecem na grade; **Ver mais** abre o catálogo oficial do Aprova. O novo levantamento está em [docs/aprova-secretarias-2026-11-13.json](docs/aprova-secretarias-2026-11-13.json).

Quatro serviços possuem destino individual publicado no campo `link_servico` da API pública do portal. Os outros cinco abrem o catálogo oficial, pois sua lista pública informa os nomes sem publicar links individuais; nenhum endereço foi construído a partir do identificador do processo.

A seção **Serviços por secretaria** filtra os serviços vinculados a Desenvolvimento Urbano, Meio Ambiente, Finanças e Segurança Cidadã, Mobilidade e Defesa Civil. Os vínculos usam a secretaria informada pelo portal quando disponível e as atribuições oficiais nos demais casos, conforme registrado no levantamento. No painel, o campo **Secretaria responsável** permite ajustar a associação, e **Apresentação do card** escolhe entre somente texto e imagem do Aprova com texto.

A campanha de satisfação usa **Exibir somente a imagem**, mantendo a arte como link acessível e removendo os textos e o botão da apresentação pública. Essa opção pode ser ajustada no editor de eventos e campanhas.

A migração `aprova-secretarias-v1-2026-11-13` aplica essas mudanças uma única vez nas instalações existentes. Cria uma cópia anterior em `storage/content.before-aprova-secretarias-v1-2026-11-13.json`, preserva as demais edições, notícias e banners e não repõe cards excluídos posteriormente no painel.

## Popularidade dos serviços

Os cliques nos cards (inclusive por secretaria) e nos resultados da busca são registrados no servidor e ordenam os serviços do mais acessado para o menos acessado. Em caso de empate, a ordem cadastrada é preservada. A contagem começa com o primeiro clique após esta atualização; não há estimativa de acessos anteriores nem identificação de visitantes únicos.

No painel, **Cards de serviços → Mais acessados** mostra o total de cliques, a quantidade de serviços acessados, o líder e os cinco serviços publicados com mais acessos. Cada serviço também exibe seu contador. Os dados são atualizados ao abrir a página, ao retornar à aba, a cada minuto ou pelo botão **Atualizar dados**. Totais incluem serviços ocultos que já receberam acessos; o ranking considera os publicados.

As contagens ficam em `storage/content.json`, separadas dos campos editáveis dos serviços. Edições e reinícios preservam os números, e cliques simultâneos são gravados em sequência. A rota pública `POST /api/services/:id/access` aceita apenas serviços publicados e solicitações da mesma origem. O destino original do serviço continua disponível se o registro de acesso falhar.

## Banners do Hero

No painel, acesse **Banners do Hero** para enviar, substituir ou remover cada versão e conferir sua prévia:

- Desktop: proporção **16:5**, recomendado **1920 × 600 px**.
- Mobile: proporção **4:5**, recomendado **1080 × 1350 px**.

São aceitos PNG, JPEG, WebP e GIF de até 4 MB. A imagem ocupa a área visual do Hero e os botões e a busca ficam abaixo dela, sem sobreposição. A versão mobile é usada até 760 px; acima disso, usa-se desktop. Quando não há imagem disponível para uma tela, o Hero original aparece nela. Os campos iniciais ficam vazios.

Ative **Ativar carrossel** para cadastrar até 20 banners. Cada banner tem versões desktop/mobile, descrições para acessibilidade e um **Link de destino do banner**, obrigatório no carrossel. O clique na imagem abre esse endereço na mesma aba. Use as setas do painel para ordenar os banners ou a lixeira para remover um item; depois clique em **Salvar banners**. Desativar o carrossel preserva os itens cadastrados e exibe somente o primeiro banner.

No site, os banners disponíveis para a tela alternam a cada 8 segundos com transição suave de 350 ms. A imagem ocupa 100% da largura da tela no computador e no celular, sem margens laterais, moldura, sombra ou cantos arredondados. A altura acompanha a proporção original da imagem, sem recortes. O banner não exibe faixa de controles, indicadores, contador ou botões. Deslize horizontalmente ou use as setas do teclado para trocar de imagem. Pressione espaço com o carrossel em foco para pausar ou retomar a troca automática. A troca pausa durante o toque, a navegação por teclado e quando a aba está oculta; a preferência por movimento reduzido mantém a navegação manual. Banners antigos são preservados ao abrir o painel e podem receber um link mesmo sem ativar o carrossel.

## Notícias do portal oficial

A página principal busca as seis notícias mais recentes de `https://paulista.pe.gov.br/`, pela API pública do WordPress, com título, resumo, foto, categoria, data e link para a publicação original. O servidor disponibiliza `/api/news` e guarda a última resposta em `storage/official-news.json`. As consultas ao portal são renovadas a cada cinco minutos, conforme os acessos; o navegador consulta as atualizações junto com os demais conteúdos a cada minuto e ao voltar à aba.

Se o portal estiver indisponível, permanece a última sincronização, inclusive após reiniciar o servidor. O arquivo `public/data/news.json` serve de reserva inicial e pode ser atualizado, com cópias locais das imagens, executando `npm run news:sync` antes de `npm run build`. Os cadastros de notícias do painel são preservados; a página principal prioriza o feed oficial. A busca de notícias não bloqueia o carregamento dos serviços e banners.
