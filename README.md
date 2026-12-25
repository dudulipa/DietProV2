# MacroPulse

Diário alimentar que aprende o seu gasto calórico real. Ele compara o que você come com a tendência do seu peso e ajusta a meta toda semana. Funciona offline, sem conta e sem servidor: os dados ficam no navegador do aparelho.

- **Diário** com busca na tabela TACO e no Open Food Facts, receitas, código de barras e leitura da tabela nutricional pela câmera.
- **Gasto adaptativo** a partir da tendência de peso e das calorias registradas, com o nível de confiança sempre visível.
- **Check-in semanal** que explica o que mudou e propõe a nova meta, que você aceita ou não.
- **Análises** de peso, gasto, calorias e balanço energético.
- **Backup** em JSON e planilhas CSV.

## Rodar localmente

Requer Node 20 ou mais recente.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # testes
npm run build      # verifica os tipos e gera dist/
npm run preview    # serve dist/, com service worker
```

A câmera só funciona em `https://` ou `localhost`. Para testar no celular, use a versão publicada.

## Publicar

### Vercel

Importe o repositório em [vercel.com/new](https://vercel.com/new) e confirme. O `vercel.json` já define framework, cache e cabeçalhos; não há variáveis de ambiente.

### GitHub Pages

1. No repositório, abra **Settings → Pages** e escolha **GitHub Actions** em *Source*.
2. Envie para a branch `main` ou rode o workflow **Deploy GitHub Pages** manualmente.

O workflow define `VITE_BASE_PATH` com o nome do repositório. Para conferir esse build na sua máquina:

```bash
VITE_BASE_PATH=/macropulse/ npm run build
VITE_BASE_PATH=/macropulse/ npm run preview
```

## Dados e privacidade

- Tudo fica no IndexedDB do navegador. Limpar os dados do site apaga o histórico, então baixe um backup em **Configurações** de vez em quando.
- A única conexão externa é com o Open Food Facts, que recebe o termo buscado ou o código de barras. Fotos de rótulos são lidas no próprio aparelho.
- Sem servidor, o lembrete diário só notifica com o app aberto ou em segundo plano. Com ele fechado, o aviso aparece ao abrir.

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `src/engine` | Cálculos de tendência, gasto, metas e check-in. Funções puras, sem React nem banco. |
| `src/db` | Dexie, repositórios, catálogo inicial e backup. |
| `src/features` | Uma pasta por área do app. |
| `src/components` | Layout e componentes de interface. |

Alimentos: tabela TACO (NEPA/Unicamp) e [Open Food Facts](https://world.openfoodfacts.org) (licença ODbL). O MacroPulse faz estimativas e não substitui acompanhamento de nutricionista ou médico.
