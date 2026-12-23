# caderneta-web

Telas da Caderneta: agenda, clientes e caixa para negócios que atendem com hora marcada. É uma base só, e as palavras, os serviços, a cor e o desenho mudam conforme o ramo (clínica, barbearia, pet shop ou estúdio).

React 19, TypeScript e Vite. O servidor fica em [caderneta-api](https://github.com/AlvaroMGueiros/caderneta-api).

![Tela Hoje, com o próximo horário, o resumo do dia e a agenda da equipe](docs/hoje.png)

Os clientes, telefones e valores da imagem são inventados.

## Rodar

```
npm install
npm run dev     # http://127.0.0.1:5200
npm test        # regras de agenda, clientes e dinheiro
npm run build
```

## Onde fica cada coisa

- `src/dados/ramos.ts`: palavras, cores e exemplos de cada ramo. Um ramo novo é mais um item aqui.
- `src/regras.ts`: conflito de horário, ritmo de retorno e contas do mês. Sem tela, com testes.
- `src/dados/loja.ts`: guarda os dados. Hoje usa o `localStorage` do navegador.
- `src/telas/`: as telas, uma por área.

## Situação

As telas ainda usam dados de exemplo no navegador e não conversam com o servidor. Trocar isso é mudar a `loja.ts`. Também faltam a tela de login, o envio automático de WhatsApp e os planos de assinatura.
