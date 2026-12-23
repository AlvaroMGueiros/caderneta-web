<img src="docs/marca/caderneta.svg" alt="Caderneta" width="280">

# caderneta-web

Telas da Caderneta: agenda, clientes e caixa para negócios que atendem com hora marcada. É uma base só, e as palavras, os serviços, a cor e o desenho mudam conforme o ramo (clínica, barbearia, pet shop ou estúdio).

React 19, TypeScript e Vite. O servidor fica em [caderneta-api](https://github.com/AlvaroMGueiros/caderneta-api).

![Tela Hoje, com o próximo horário, o resumo do dia e a agenda da equipe](docs/hoje.png)

![Página em que o cliente marca sozinho, com o cartão de horário preenchido](docs/marcar.png)

Os nomes, telefones e valores das imagens são inventados.

## Rodar

```
npm install
npm run dev     # http://127.0.0.1:5200
npm test        # regras de agenda, clientes e dinheiro, e a conversa com o servidor
npm run build
npm run build:vitrine   # só o exemplo, sem servidor nem conta
```

Pra usar com conta, suba também o [caderneta-api](https://github.com/AlvaroMGueiros/caderneta-api) na porta 8090. Em desenvolvimento, o Vite repassa `/api` pra ele. Sem o servidor, o botão "Ver com dados de exemplo" abre o sistema inteiro com dados inventados, guardados só no navegador.

## Onde fica cada coisa

- `src/dados/ramos.ts`: palavras, cores e exemplos de cada ramo. Um ramo novo é mais um item aqui.
- `src/regras.ts`: conflito de horário, ritmo de retorno e contas do mês. Sem tela, com testes.
- `src/dados/loja.ts`: o que as telas mostram, a sessão e o desfazer.
- `src/dados/casa.ts`: onde os dados moram. São duas versões com o mesmo formato, uma no servidor e outra no navegador, pro exemplo.
- `src/dados/pagina.ts`: a página pública, em que a pessoa de fora marca pelo link do negócio.
- `src/dados/vitrine.ts`: os quatro negócios de demonstração, iguais aos sites que abrem a agenda deles.
- `src/ponte.ts`: o que a vitrine oferece a esses sites, como os horários livres de cada dia.
- `docs/marca/`: o logo em SVG, pra fundo claro, fundo escuro e uma cor só.
- `src/telas/`: as telas, uma por área.

## Publicar

As telas chamam `/api` no próprio endereço, e o cookie de sessão só vale ali. Então as telas e o servidor precisam ficar no mesmo domínio, por exemplo com a hospedagem das telas repassando `/api`.

## Vitrine

`npm run build:vitrine` gera em `dist-vitrine` uma versão que roda em qualquer hospedagem de arquivos. `#/exemplo/derme` abre o painel de um negócio e `#/exemplo/derme/marcar` abre a página do cliente. As duas conversam entre si: marcou de um lado, aparece do outro. Os dados ficam no navegador e recomeçam a cada dia.

## Situação

Funciona com conta: criar, entrar, montar a agenda, marcar, receber e abrir a página pública. Ainda não está no ar. Faltam recuperar a senha por e-mail, mais de uma pessoa entrando no mesmo negócio, tirar serviço ou profissional da lista, o envio automático de WhatsApp e os planos de assinatura.
