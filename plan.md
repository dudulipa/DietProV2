# MacroPulse — Plano Arquitetural e Roadmap de Implementação

> **Documento-fonte para implementação autônoma (Claude Code).**
> Aplicativo Web PWA Local-First de Rastreamento Nutricional com Algoritmo Adaptativo de Gasto Energético (estilo MacroFactor), focado no Brasil, 100% client-side, gratuito e offline-first.

---

## 1. Visão Geral e Decisões de Arquitetura

### 1.1 Filosofia Central do Produto
O **MacroPulse** segue a filosofia **neutra em aderência** (*adherence-neutral*):
- **Sem punição nem julgamento:** exceder ou ficar abaixo da meta calórica nunca exibe alertas vermelhos agressivos, bloqueios ou mensagens culpabilizadoras. O app trata o consumo registrado apenas como **dado** para calibrar o modelo energético.
- **Feedback baseado em evidência real:** em vez de depender permanentemente de fórmulas populacionais estáticas, o motor matemático cruza o histórico real de calorias ingeridas com a **tendência suavizada de peso corporal (EMA)** para estimar dinamicamente o **TDEE real** (*Total Daily Energy Expenditure*) do usuário.
- **Privacidade absoluta e custo zero:** nenhum servidor próprio, nenhum login obrigatório, zero telemetria. Todos os dados vivem no dispositivo do usuário (`IndexedDB` via `Dexie.js`), com portabilidade total via exportação/importação JSON e CSV.

### 1.2 Stack Tecnológica e Versões Alvo

| Camada | Tecnologia | Versão Alvo | Justificativa Arquitetural |
| :--- | :--- | :--- | :--- |
| **Core UI** | React + TypeScript | `react@^19.0.0`, `typescript@^5.7.0` | Tipagem `strict: true`, zero `any`, ecossistema maduro. |
| **Build Tool** | Vite | `vite@^6.1.0` | HMR instantâneo, code-splitting nativo, suporte direto a PWA e deploy estático. |
| **Estilização** | Tailwind CSS v4 + Lucide | `tailwindcss@^4.0.0`, `@tailwindcss/vite`, `lucide-react@^0.475.0` | Design tokens em `@theme` no CSS, zero overhead de runtime, ícones SVG tree-shakeable. |
| **Roteamento** | React Router | `react-router-dom@^7.1.0` | `HashRouter` por padrão (zero 404 em GitHub Pages, Vercel e PWA offline sem hacks de servidor). |
| **Persistência** | Dexie.js | `dexie@^4.0.11`, `dexie-react-hooks@^1.1.7` | Wrapper tipado sobre IndexedDB com reatividade live (`useLiveQuery`) e índices compostos. |
| **Validação** | Zod | `zod@^3.24.0` | Validação rigorosa de backups JSON importados, respostas da API Open Food Facts e formulários. |
| **Gráficos** | Recharts | `recharts@^2.15.0` | Gráficos declarativos em SVG com tooltips customizados e responsividade em mobile/desktop. |
| **PWA / Offline** | `vite-plugin-pwa` | `vite-plugin-pwa@^0.21.1` | Geração automática de Service Worker (Workbox), precache de assets e manifest instalável. |
| **Barcode** | `BarcodeDetector` + `@zxing/browser` | `@zxing/browser@^0.1.5`, `@zxing/library@^0.21.3` | API nativa quando suportada + fallback cross-browser (iOS Safari/Firefox), **lazy-loaded**. |
| **OCR Local** | `tesseract.js` | `tesseract.js@^5.1.1` | OCR em Web Worker com idioma `por`, **lazy-loaded** e cacheado pelo Service Worker após 1º uso. |
| **Testes** | Vitest + Testing Library | `vitest@^3.0.0`, `@testing-library/react`, `fake-indexeddb@^6.0.0` | Suíte rápida para motor matemático (`tdeeEngine`), parser ANVISA e camada Dexie. |

### 1.3 Decisões Arquiteturais Críticas (ADRs)

1. **Datas locais em formato canônico `DateKey` (`YYYY-MM-DD`):**
   - Nunca usar `new Date("YYYY-MM-DD")` (interpretado em UTC, causando deslocamento de dia no fuso do Brasil `UTC-3`).
   - Toda data calendário no app usa a string local `YYYY-MM-DD` manipulada exclusivamente por funções puras em `src/utils/date.ts`.
2. **Unidades canônicas no banco de dados:**
   - Peso corporal sempre armazenado em **kg** (`number`, precisão de 2 casas).
   - Altura sempre em **cm**; líquidos em **ml**; nutrientes de alimentos sempre normalizados **por 100g (ou 100ml)** + array de porções práticas (`servingSizes`).
   - Conversão para `lb` acontece exclusivamente na camada de apresentação e entrada de formulários (`src/utils/units.ts`).
3. **Imutabilidade histórica nos registros alimentares (`FoodLogEntry`):**
   - Ao registrar um alimento, o `FoodLogEntry` salva um **snapshot desnormalizado** de `kcal`, `protein`, `carbs`, `fat`, `fiber`, `sodium` e `foodName`.
   - Editar ou excluir um alimento customizado ou receita no futuro **jamais altera** o histórico calórico passado nem distorce o TDEE calculado retroativamente.
4. **Motor matemático 100% puro e determinístico (`src/engine/`):**
   - Nenhuma dependência de React, DOM ou Dexie dentro de `src/engine/`.
   - Em vez de manter caches mutáveis sujeitos a inconsistência quando o usuário edita um peso de 5 dias atrás, o motor recalcula a linha do tempo completa de forma pura a partir dos logs ordenados (para 1.000 dias de histórico, a execução leva `< 2ms`).
5. **Compatibilidade de Deploy Duplo (Vercel + GitHub Pages):**
   - `vite.config.ts` usa `base: process.env.VITE_BASE_PATH || './'`.
   - Roteamento com `HashRouter` elimina qualquer 404 ao recarregar rotas em subdiretórios (ex.: `https://usuario.github.io/macropulse/#/analytics`) e em modo offline PWA.
   - Inclui `vercel.json` com headers de cache otimizados para SPA/PWA e `.github/workflows/deploy-pages.yml` pronto para publicação automática no GitHub Pages.
6. **Code Splitting rigoroso:**
   - O bundle inicial carrega apenas Shell, Dashboard e Diário.
   - `recharts` (Analytics), `@zxing/browser` (Barcode) e `tesseract.js` (OCR) ficam em chunks separados carregados sob demanda (`React.lazy` + `import()`).

### 1.4 Diagrama Completo de Pastas e Arquivos

```text
/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml            # CI/CD automático para GitHub Pages
├── public/
│   ├── icon.svg                        # Ícone vetorial mestre (gerador de PNGs)
│   ├── pwa-192x192.png                 # Ícone PWA padrão
│   ├── pwa-512x512.png                 # Ícone PWA alta resolução
│   ├── pwa-maskable-512x512.png        # Ícone adaptativo Android
│   └── apple-touch-icon.png            # Ícone 180x180 para iOS Safari
├── scripts/
│   └── generate-icons.mjs              # Script Node para gerar os PNGs a partir de public/icon.svg
├── src/
│   ├── main.tsx                        # Bootstrap React, HashRouter, registro PWA
│   ├── App.tsx                         # Definição de rotas, guard de Onboarding e ErrorBoundary
│   ├── index.css                       # Tailwind v4 (@import "tailwindcss"), @theme tokens e utilitários
│   ├── types/
│   │   ├── domain.ts                   # Todas as interfaces de domínio e enums
│   │   ├── engine.ts                   # Contratos de entrada/saída do tdeeEngine
│   │   └── backup.ts                   # Envelope versionado de Backup JSON e tipos CSV
│   ├── utils/
│   │   ├── date.ts                     # Manipulação segura de DateKey (YYYY-MM-DD) local
│   │   ├── units.ts                    # Conversões kg/lb, formatação numérica PT-BR
│   │   ├── text.ts                     # Normalização de acentos, tokenização e fuzzy score
│   │   └── csv.ts                      # Geração de CSV com BOM UTF-8 e escape RFC 4180
│   ├── db/
│   │   ├── database.ts                 # Instância Dexie, definição de tabelas e índices
│   │   ├── seed.ts                     # Carregamento idempotente do banco TACO/TBCA no 1º acesso
│   │   ├── repositories/
│   │   │   ├── profileRepo.ts          # CRUD de perfil, metas e preferências
│   │   │   ├── foodRepo.ts             # Busca offline, favoritos, recentes, custom foods e receitas
│   │   │   ├── foodLogRepo.ts          # Registros diários, cópia de refeição, status do dia e água
│   │   │   ├── weightRepo.ts           # Pesagens e medidas corporais
│   │   │   └── checkInRepo.ts          # Histórico de Check-Ins semanais
│   │   └── backupService.ts            # Export/Import JSON (Zod), Export CSV, Reset seguro
│   ├── data/
│   │   └── tacoSeed.json               # ~130 alimentos brasileiros comuns (TACO/TBCA) com porções práticas
│   ├── services/
│   │   └── openFoodFacts.ts            # Cliente API v2 Open Food Facts (busca + barcode) com cache Dexie
│   ├── engine/
│   │   ├── constants.ts                # Constantes fisiológicas, pisos calóricos e limites de clamping
│   │   ├── bmr.ts                      # Mifflin-St Jeor + multiplicadores de atividade (Bootstrap)
│   │   ├── weightTrend.ts              # Cálculo de EMA de peso com tratamento de gaps e picos
│   │   ├── tdeeCalculator.ts           # Balanço energético em janela móvel + suavização + confiança
│   │   ├── macroCalculator.ts          # Distribuição de P/C/G, fibra, água e peso de referência ajustado
│   │   ├── checkInEngine.ts            # Motor de Check-In semanal, explicações e recálculo de metas
│   │   ├── index.ts                    # API pública unificada `computeAdaptiveState()`
│   │   └── __tests__/
│   │       ├── bmr.test.ts
│   │       ├── weightTrend.test.ts
│   │       ├── tdeeCalculator.test.ts
│   │       ├── macroCalculator.test.ts
│   │       └── checkInEngine.test.ts
│   ├── hooks/
│   │   ├── useAdaptiveState.ts         # Conecta Dexie (`useLiveQuery`) ao `computeAdaptiveState()`
│   │   ├── useDailyNutrition.ts        # Totais e saldo do dia selecionado
│   │   ├── useFoodSearch.ts            # Busca híbrida (Dexie instantânea + OFF debounced)
│   │   ├── usePwaUpdate.ts             # Controle de atualização do Service Worker e status offline
│   │   └── useToast.ts                 # Sistema global de notificações/desfazer (Undo)
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Modal.tsx               # Bottom-sheet no mobile, dialog centralizado no desktop
│   │   │   ├── Badge.tsx
│   │   │   ├── ProgressBar.tsx
│   │   │   ├── RingProgress.tsx        # Anel SVG de calorias/macros com animação suave
│   │   │   ├── SegmentedControl.tsx
│   │   │   ├── EmptyState.tsx
│   │   │   ├── Skeleton.tsx
│   │   │   └── ToastContainer.tsx
│   │   └── layout/
│   │       ├── AppShell.tsx            # Layout adaptativo (Sidebar desktop + BottomNav mobile)
│   │       ├── BottomNav.tsx           # 5 destinos + botão central `+` (Quick Action Sheet)
│   │       ├── Sidebar.tsx             # Navegação lateral desktop (>= 768px)
│   │       ├── QuickActionSheet.tsx    # Ações rápidas: Alimento, Quick Add, Peso, Barcode, OCR
│   │       └── OfflineBanner.tsx       # Indicador discreto de modo offline / atualização PWA
│   └── features/
│       ├── onboarding/
│       │   ├── OnboardingPage.tsx      # Fluxo guiado em 4 passos + preview ao vivo do TDEE/macros
│       │   └── OnboardingStepSummary.tsx
│       ├── dashboard/
│       │   ├── DashboardPage.tsx       # Visão Hoje: TDEE, Macros, Água, Tendência de Peso, Check-In
│       │   ├── TdeeHeroCard.tsx
│       │   ├── MacrosOverviewCard.tsx
│       │   ├── HydrationCard.tsx
│       │   └── WeightSnapshotCard.tsx
│       ├── diary/
│       │   ├── DiaryPage.tsx           # Diário alimentar com navegação de data e saldo fixo
│       │   ├── DateNavigator.tsx
│       │   ├── StickyMacroBar.tsx      # Barra fixa de saldo restante (neutra em aderência)
│       │   ├── MealSection.tsx         # Bloco de refeição com copiar de ontem e edição inline
│       │   ├── FoodSearchModal.tsx     # Busca híbrida (Recentes, Favoritos, Todos, Meus, Receitas)
│       │   ├── FoodPortionModal.tsx    # Seleção de quantidade/porção e preview de macros
│       │   ├── QuickAddModal.tsx       # Lançamento rápido apenas de kcal/P/C/G
│       │   ├── CustomFoodModal.tsx     # Criação/edição de alimento personalizado
│       │   └── RecipeBuilderModal.tsx  # Criação/edição de receita com rendimento por porção ou peso final
│       ├── scanner/                    # MÓDULO LAZY-LOADED (chunk isolado)
│       │   ├── cameraUtils.ts          # getUserMedia, gestão de tracks, torch, tratamento de erros iOS/Android
│       │   ├── BarcodeScannerModal.tsx # BarcodeDetector nativo + fallback @zxing/browser
│       │   ├── imagePreprocess.ts      # Pipeline Canvas (grayscale, contraste, limiarização)
│       │   ├── anvisaParser.ts         # Parser Regex padrão ANVISA (RDC 429/2020 e RDC 360/2003)
│       │   ├── __tests__/
│       │   │   └── anvisaParser.test.ts
│       │   ├── OcrWorkerService.ts     # Encapsula Tesseract.js Web Worker sob demanda + progresso
│       │   └── LabelOcrModal.tsx       # Captura/Upload -> Processamento -> Tela de Revisão Editável
│       ├── weight/
│       │   ├── WeightPage.tsx          # Registro rápido de peso/medidas + tabela histórica
│       │   └── LogWeightModal.tsx
│       ├── analytics/                  # MÓDULO LAZY-LOADED (Recharts isolado)
│       │   ├── AnalyticsPage.tsx       # Seletor de período (7d, 30d, 90d, Tudo) + 4 gráficos
│       │   ├── WeightTrendChart.tsx    # Peso na balança (pontos) vs Tendência EMA (linha suave)
│       │   ├── TdeeEvolutionChart.tsx  # Evolução do TDEE estimado + banda de confiança
│       │   ├── CalorieIntakeChart.tsx  # Ingestão diária vs Meta alvo
│       │   └── EnergyBalanceChart.tsx  # Déficit/superávit diário + distribuição de macros
│       ├── checkin/
│       │   ├── CheckInModal.tsx        # Fluxo guiado de Check-In semanal
│       │   └── CheckInHistoryList.tsx
│       └── settings/
│           ├── SettingsPage.tsx        # Perfil, objetivos, unidades, backups, alimentos/receitas, reset
│           ├── BackupSection.tsx       # Export JSON, Import JSON com validação, Export CSV
│           └── ManageCatalogModal.tsx  # Gerenciamento de Alimentos Customizados e Receitas
├── index.html                          # Meta tags PWA, theme-color, viewport-fit=cover
├── package.json
├── tsconfig.json                       # strict: true, noUnusedLocals, noUncheckedIndexedAccess
├── vite.config.ts                      # React, Tailwind v4, VitePWA, manualChunks, base dinâmico
├── vitest.config.ts                    # Ambiente jsdom + fake-indexeddb
└── vercel.json                         # Headers de cache e segurança para deploy na Vercel
```

---

## 2. Design System & Diretrizes de UI/UX

### 2.1 Estética e Direção Visual
Visual **Dark Mode Premium** inspirado em aplicativos nativos de saúde e performance metabólica (MacroFactor, Whoop, Oura, Apple Health Dark):
- Fundo grafite profundo com camadas elevadas por luminosidade sutil e bordas de `1px` de baixíssimo contraste (sem sombras pesadas nem gradientes chamativos).
- **Neutralidade emocional nas cores:** ao ultrapassar a meta calórica, o app **nunca** pinta a barra de vermelho alarme; utiliza **Âmbar suave (`#F59E0B`)** ou **Índigo neutro (`#818CF8`)** com o texto `"Acima da meta (+180 kcal)"`. Vermelho (`#F43F5E`) é reservado estritamente para erros de sistema, ações destrutivas (excluir/resetar) ou alerta de segurança clínica (ex.: piso calórico atingido).

### 2.2 Paleta de Cores Exata (Tailwind v4 `@theme`)

| Token CSS | Hex | Uso Principal |
| :--- | :--- | :--- |
| `--color-bg-base` | `#090B10` | Canvas principal da aplicação |
| `--color-bg-surface` | `#121620` | Cards, bottom-sheets, sidebar, barra inferior |
| `--color-bg-elevated` | `#1A202E` | Inputs, botões secundários, hover states, tooltips |
| `--color-border-subtle` | `#242B3D` | Bordas de `1px` de cards e divisórias |
| `--color-border-strong` | `#333D54` | Bordas em foco / elementos selecionados |
| `--color-text-primary` | `#F4F6FA` | Títulos, valores numéricos principais (contraste > 15:1) |
| `--color-text-secondary` | `#9CA6BC` | Rótulos, subtítulos, unidades (contraste > 7:1) |
| `--color-text-muted` | `#64708A` | Placeholders, timestamps, legendas secundárias |
| `--color-accent-primary` | `#2DD4BF` | Ação primária, TDEE, tendência EMA, calorias (Teal-400) |
| `--color-accent-primary-hover` | `#14B8A6` | Hover de botões primários (Teal-500) |
| `--color-macro-protein` | `#38BDF8` | Proteínas (Sky-400) |
| `--color-macro-carbs` | `#FBBF24` | Carboidratos (Amber-400) |
| `--color-macro-fat` | `#A78BFA` | Gorduras (Violet-400) |
| `--color-macro-fiber` | `#34D399` | Fibras (Emerald-400) |
| `--color-hydration` | `#60A5FA` | Água / Hidratação (Blue-400) |
| `--color-status-positive` | `#34D399` | Confiança alta, check-in salvo, backup concluído |
| `--color-status-neutral-over` | `#818CF8` | Excedente calórico neutro em aderência (Indigo-400) |
| `--color-status-warning` | `#F59E0B` | Confiança média, divergência em OCR, aviso de piso |
| `--color-status-danger` | `#F43F5E` | Apenas erros críticos e ações destrutivas (Rose-500) |

### 2.3 Tipografia e Números Tabulares
- **Fonte principal:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (carregada com `font-display: swap` e fallback do sistema sem bloqueio offline).
- **Regra obrigatória de números:** todo valor numérico dinâmico (kcal, gramas, peso, TDEE, datas, porcentagens, gráficos) **DEVE** aplicar a classe `tabular-nums` (`font-variant-numeric: tabular-nums`) para evitar trepidação horizontal durante digitação, busca ou transições.
- **Escala tipográfica:**
  - KPI Hero (TDEE / Calorias restantes): `text-3xl sm:text-4xl font-bold tracking-tight tabular-nums`
  - Título de Página: `text-xl sm:text-2xl font-semibold tracking-tight`
  - Título de Card / Seção: `text-sm font-semibold uppercase tracking-wider text-text-secondary`
  - Corpo / Item de Lista: `text-sm sm:text-base font-normal`
  - Metadados / Micro-labels: `text-xs font-medium text-text-secondary`

### 2.4 Espaçamento, Grid e Regras Mobile-First
- **Touch targets:** todos os botões, abas, ícones clicáveis e linhas de seleção devem ter área mínima de `44px × 44px` (`min-h-11 min-w-11`).
- **Safe Areas (iOS Notch / Home Indicator):**
  - Viewport com `viewport-fit=cover`.
  - BottomNav inclui `pb-[env(safe-area-inset-bottom)]`.
  - Conteúdo principal tem `pb-24 md:pb-8` para nunca ficar encoberto pela barra inferior.
- **Breakpoints:**
  - Mobile (`< 768px`): coluna única (`px-4`), navegação inferior fixa (`BottomNav`) com 4 abas (`Hoje`, `Diário`, `Peso`, `Analytics`) + botão central destacado `+` (abre `QuickActionSheet`), e acesso a `Configurações` no topo direito do cabeçalho. Modais abrem como **Bottom Sheet** com borda superior arredondada (`rounded-t-2xl`).
  - Desktop (`>= 768px`): `Sidebar` fixa à esquerda (`w-64`) com 5 links (`Hoje`, `Diário`, `Peso`, `Analytics`, `Configurações`) + botão primário `+ Registro Rápido`, e container principal centralizado (`max-w-5xl mx-auto px-8 py-6`) com grid de 2 ou 3 colunas no Dashboard e Analytics.
- **Raio de borda:** Cards `rounded-2xl`, inputs/botões `rounded-xl`, badges/pills `rounded-full`.

### 2.5 Estados Vazios, Carregamento e Micro-interações
- **Estados Vazios (Empty States):** nunca exibir telas em branco ou gráficos quebrados.
  - *Sem alimentos no dia:* ilustração linear (Lucide `Utensils`), texto curto ("Nada registrado neste dia ainda") + 3 chips de ação imediata (`Buscar alimento`, `Código de barras`, `Copiar de ontem`).
  - *Analytics com < 3 dias de dados:* exibir gráfico com linha tracejada de estimativa inicial (Bootstrap) + badge `"Coletando dados iniciais (X/14 dias para adaptação completa)"`.
  - *Busca sem resultados:* exibir botão direto `"Criar '[termo buscado]' como alimento personalizado"` + `"Buscar online no Open Food Facts"` (se online).
- **Micro-interações:**
  - Transições suaves de barras e anéis (`transition-all duration-300 ease-out`).
  - Feedback imediato em exclusões: toast inferior com botão **"Desfazer"** por 5 segundos antes ou com restauração imediata no Dexie.
  - Vibração háptica leve (`navigator.vibrate?.(35)`) ao ler código de barras com sucesso ou registrar água/peso em dispositivos móveis compatíveis.
  - Respeito a `prefers-reduced-motion: reduce`.

---

## 3. Modelagem de Dados (Dexie / IndexedDB)

### 3.1 Esquema de Tabelas e Índices (`src/db/database.ts`)

Nome do banco: `MacroPulseDB` (versão inicial `1`).

| Tabela | Chave Primária | Índices Dexie | Descrição |
| :--- | :--- | :--- | :--- |
| `profile` | `id` (`'default'`) | `id` | Registro singleton do perfil do usuário, objetivo atual e configurações. |
| `foods` | `id` (UUID ou `taco_*`) | `id, normalizedName, barcode, source, isFavorite, lastUsedAt, *searchTokens` | Catálogo unificado: seed TACO, cache Open Food Facts, alimentos customizados e receitas. |
| `foodLogs` | `id` (UUID) | `id, date, [date+mealSlot], foodId, createdAt` | Itens ingeridos com snapshot imutável de macros. |
| `dayLogs` | `date` (`YYYY-MM-DD`) | `date, status` | Metadados por dia: status (`complete`/`incomplete`/`fasting`), ingestão de água (`waterMl`) e nota. |
| `weightLogs` | `date` (`YYYY-MM-DD`) | `date` | Uma pesagem consolidada por dia (kg) + medidas opcionais (cintura, % gordura). |
| `checkIns` | `id` (UUID) | `id, date, createdAt` | Histórico imutável de Check-Ins semanais e metas aplicadas. |

Definição exata do schema Dexie v1:
```ts
this.version(1).stores({
  profile: 'id',
  foods: 'id, normalizedName, barcode, source, isFavorite, lastUsedAt, *searchTokens',
  foodLogs: 'id, date, [date+mealSlot], foodId, createdAt',
  dayLogs: 'date, status',
  weightLogs: 'date',
  checkIns: 'id, date, createdAt',
});
```

### 3.2 Interfaces TypeScript Completas (`src/types/domain.ts`)

```ts
export type DateKey = string; // Formato estrito 'YYYY-MM-DD' no fuso horário local

export type BiologicalSex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type MacroPreference = 'balanced' | 'high_protein' | 'low_carb' | 'low_fat';
export type WeightUnit = 'kg' | 'lb';
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Domingo ... 6 = Sábado

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'supper';
export type FoodSource = 'taco' | 'openfoodfacts' | 'custom' | 'recipe';
export type DayLogStatus = 'complete' | 'incomplete' | 'fasting';

export interface MacroTargets {
  calories: number;        // kcal/dia (arredondado para múltiplo de 10)
  proteinGrams: number;    // g/dia
  carbsGrams: number;      // g/dia
  fatGrams: number;        // g/dia
  fiberGrams: number;      // g/dia
  waterMl: number;         // ml/dia
}

export interface UserProfile {
  id: 'default';
  name: string;
  sex: BiologicalSex;
  birthYear: number;               // Ex.: 1994 (evita pedir data completa se não quiser)
  heightCm: number;                // 100..250
  initialWeightKg: number;         // Peso no onboarding
  activityLevel: ActivityLevel;
  goalType: GoalType;
  /**
   * Taxa semanal alvo em % do peso corporal (sinalizada):
   * lose: ex. -0.5 a -1.0 (% / semana)
   * maintain: 0
   * gain: ex. +0.25 a +0.5 (% / semana)
   */
  weeklyRatePercent: number;
  maintenanceAnchorKg?: number;    // Peso de referência para modo manutenção
  macroPreference: MacroPreference;
  customTdeeOverride?: number;     // Opcional: se o usuário já conhece seu TDEE inicial
  bootstrapTdee: number;           // Mifflin-St Jeor * fator (ou override)
  currentTargets: MacroTargets;
  checkInDay: DayOfWeek;           // Default: 1 (Segunda-feira)
  weightUnit: WeightUnit;          // Default: 'kg'
  remindersEnabled: boolean;
  reminderTime?: string;           // 'HH:mm', ex. '20:00'
  onboardingCompleted: boolean;
  createdAt: string;               // ISO timestamp
  updatedAt: string;               // ISO timestamp
}

export interface ServingSize {
  id: string;
  label: string;                   // Ex.: '1 colher de sopa', '1 unidade média', '100g'
  grams: number;                   // Equivalente em gramas (ou ml)
  isDefault?: boolean;
}

export interface NutrientsPer100g {
  calories: number;                // kcal por 100g/ml
  protein: number;                 // g
  carbs: number;                   // g
  fat: number;                     // g
  saturatedFat?: number;           // g
  fiber?: number;                  // g
  sodiumMg?: number;               // mg
}

export interface RecipeIngredient {
  foodId: string;
  foodName: string;
  grams: number;
  nutrientsSnapshot: NutrientsPer100g;
}

export interface FoodItem {
  id: string;                      // Ex.: 'taco_arroz_branco' ou crypto.randomUUID()
  name: string;                    // Ex.: 'Arroz branco cozido'
  brand?: string;                  // Ex.: 'TACO', 'Nestlé', 'Caseiro'
  normalizedName: string;          // Sem acentos, lowercase (para busca instantânea)
  searchTokens: string[];          // MultiEntry index Dexie: palavras normalizadas
  barcode?: string;                // EAN-13 / EAN-8 / UPC
  source: FoodSource;
  unitType: 'g' | 'ml';            // Base de medida
  per100g: NutrientsPer100g;
  servingSizes: ServingSize[];
  isFavorite: boolean;
  useCount: number;
  lastUsedAt?: string;             // ISO timestamp
  // Campos exclusivos quando source === 'recipe'
  recipeIngredients?: RecipeIngredient[];
  recipeServingsCount?: number;    // Rendimento em porções
  recipeFinalWeightGrams?: number; // Peso total final após cocção
  createdAt: string;
  updatedAt: string;
}

export interface FoodLogEntry {
  id: string;
  date: DateKey;
  mealSlot: MealSlot;
  foodId?: string;                 // Ausente quando for Quick Add puro
  isQuickAdd: boolean;
  foodName: string;                // Snapshot imutável
  brand?: string;
  servingLabel: string;            // Ex.: '2 colheres de sopa (50g)' ou 'Quick Add'
  grams: number;                   // 0 se Quick Add
  // Snapshot imutável dos nutrientes efetivamente consumidos nesta entrada
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  createdAt: string;
}

export interface DayLog {
  date: DateKey;
  status: DayLogStatus;            // Default implícito quando há itens: 'complete'
  waterMl: number;                 // Default: 0
  note?: string;
  updatedAt: string;
}

export interface WeightLog {
  date: DateKey;
  weightKg: number;                // Sempre armazenado em kg
  waistCm?: number;
  bodyFatPercent?: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInRecord {
  id: string;
  date: DateKey;
  periodStart: DateKey;
  periodEnd: DateKey;
  previousTdee: number;
  newTdee: number;
  tdeeDelta: number;
  startTrendWeightKg: number;
  endTrendWeightKg: number;
  avgCaloriesLogged: number;
  loggedDaysCount: number;
  weighInsCount: number;
  confidence: TdeeConfidence;
  previousTargets: MacroTargets;
  proposedTargets: MacroTargets;
  appliedTargets: MacroTargets;    // Igual ao proposed ou customizado pelo usuário
  userAccepted: boolean;
  explanationPtBr: string;         // Texto claro explicando o ajuste
  createdAt: string;
}

export type TdeeConfidence = 'bootstrapping' | 'low' | 'medium' | 'high';
```

### 3.3 Contratos do Motor Matemático (`src/types/engine.ts`) e Backup (`src/types/backup.ts`)

```ts
// src/types/engine.ts
import type {
  DateKey,
  DayLog,
  FoodLogEntry,
  MacroTargets,
  TdeeConfidence,
  UserProfile,
  WeightLog,
} from './domain';

export interface DailyEnginePoint {
  date: DateKey;
  scaleWeightKg: number | null;
  trendWeightKg: number;
  caloriesConsumed: number;
  proteinConsumed: number;
  carbsConsumed: number;
  fatConsumed: number;
  fiberConsumed: number;
  dayStatus: 'complete' | 'incomplete' | 'fasting' | 'unlogged';
  includedInTdeeCalc: boolean;
  rawTdee: number | null;
  estimatedTdee: number;           // TDEE suavizado e clamped no dia
  energyBalanceKcal: number | null;// Consumo - TDEE estimado (negativo = déficit)
  confidence: TdeeConfidence;
}

export interface AdaptiveEngineOutput {
  timeline: DailyEnginePoint[];
  latestDate: DateKey;
  currentTdee: number;
  tdee7dDelta: number;
  tdee14dDelta: number;
  currentTrendWeightKg: number;
  latestScaleWeightKg: number | null;
  weeklyWeightChangeKg: number;    // Variação da tendência nos últimos 7 dias
  confidence: TdeeConfidence;
  validLoggedDaysLast14: number;
  weighInsLast14: number;
  isCheckInDue: boolean;
}

export interface CheckInProposal {
  date: DateKey;
  periodStart: DateKey;
  periodEnd: DateKey;
  previousTdee: number;
  newTdee: number;
  tdeeDelta: number;
  startTrendWeightKg: number;
  endTrendWeightKg: number;
  avgCaloriesLogged: number;
  loggedDaysCount: number;
  weighInsCount: number;
  confidence: TdeeConfidence;
  previousTargets: MacroTargets;
  proposedTargets: MacroTargets;
  hitCalorieFloor: boolean;
  aggressiveDeficitWarning: boolean;
  explanationPtBr: string;
}

// src/types/backup.ts
import type {
  CheckInRecord,
  DayLog,
  FoodItem,
  FoodLogEntry,
  UserProfile,
  WeightLog,
} from './domain';

export interface BackupEnvelopeV1 {
  app: 'macropulse';
  schemaVersion: 1;
  exportedAt: string;              // ISO timestamp
  data: {
    profile: UserProfile | null;
    foods: FoodItem[];             // Exporta custom, recipe, favoritos e cache OFF (omite TACO padrão não modificado para manter arquivo leve)
    foodLogs: FoodLogEntry[];
    dayLogs: DayLog[];
    weightLogs: WeightLog[];
    checkIns: CheckInRecord[];
  };
}
```

---

## 4. Especificação Matemática Completa (`tdeeEngine`)

Todos os módulos desta seção residem em `src/engine/`, são funções puras sem efeitos colaterais e operam exclusivamente em `kg`, `cm` e `kcal`.

### 4.1 Constantes Fisiológicas e Parâmetros (`src/engine/constants.ts`)

| Constante | Valor | Propósito |
| :--- | :--- | :--- |
| `KCAL_PER_KG` | `7700` | Densidade energética prática do tecido corporal misto (gordura + massa magra) |
| `WEIGHT_EMA_ALPHA` | `0.10` | Fator de suavização diário da tendência de peso (meia-vida $\approx 6{,}58$ dias, janela efetiva ~19 dias) |
| `WEIGHT_GAP_MAX_EFFECTIVE_DAYS` | `3` | Teto de dias para ampliação de $\alpha$ em gaps curtos (evita que 1 pico pós-gap distorça a tendência) |
| `WEIGHT_MAX_ALPHA` | `0.25` | Teto absoluto de $\alpha_{\text{eff}}$ em retomadas até 14 dias |
| `WEIGHT_HIATUS_DAYS` | `14` | Gap acima de 14 dias sem pesagem aciona reancoragem suave ($\alpha_{\text{hiatus}} = 0{,}50$) |
| `TDEE_WINDOW_DAYS` | `14` | Janela móvel principal para cálculo do balanço energético |
| `TDEE_EMA_BETA` | `0.15` | Taxa de convergência diária do TDEE suavizado rumo ao `rawTdee` |
| `TDEE_MAX_DAILY_STEP_KCAL` | `25` | Clamping máximo de variação diária do TDEE ($\pm 25\text{ kcal/dia}$, $\le 175\text{ kcal/sem}$) |
| `MIN_LOGGED_DAYS_HIGH` | `10` | Mínimo de dias válidos de alimentação nos últimos 14 dias para confiança `high` |
| `MIN_LOGGED_DAYS_MEDIUM` | `7` | Mínimo para confiança `medium` (abaixo disso, TDEE permanece congelado) |
| `MIN_WEIGHINS_HIGH` | `5` | Mínimo de pesagens nos últimos 14 dias para confiança `high` |
| `MIN_WEIGHINS_MEDIUM` | `3` | Mínimo de pesagens nos últimos 14 dias para confiança `medium` |
| `CALORIE_FLOOR_FEMALE` | `1200` | Piso mínimo de segurança calórica (feminino) |
| `CALORIE_FLOOR_MALE` | `1500` | Piso mínimo de segurança calórica (masculino) |
| `CALORIE_FLOOR_OTHER` | `1350` | Piso mínimo de segurança calórica (outro/não especificado) |
| `FAT_ABSOLUTE_MIN_GRAMS` | `35` | Piso hormonal absoluto de gordura diária |

### 4.2 Estimativa Inicial — Bootstrap (`src/engine/bmr.ts`)

Fórmula de **Mifflin-St Jeor**:
$$\text{BMR}_{\text{male}} = 10 \cdot W + 6{,}25 \cdot H - 5 \cdot A + 5$$
$$\text{BMR}_{\text{female}} = 10 \cdot W + 6{,}25 \cdot H - 5 \cdot A - 161$$
$$\text{BMR}_{\text{other}} = 10 \cdot W + 6{,}25 \cdot H - 5 \cdot A - 78$$

Onde $W$ é o peso inicial em kg, $H$ é a altura em cm e $A = \max(15, \min(100, \text{anoAtual} - \text{birthYear}))$.

Multiplicadores de atividade (`ACTIVITY_MULTIPLIERS`):
- `sedentary`: `1.20`
- `light`: `1.375`
- `moderate`: `1.55`
- `very_active`: `1.725`
- `athlete`: `1.90`

$$\text{TDEE}_{\text{bootstrap}} = \text{customTdeeOverride} \ ?? \ \text{round}_{10}(\text{BMR} \times \text{multiplier})$$

Limites fisiológicos globais de segurança para clamping do TDEE em qualquer dia:
$$\text{TDEE}_{\min} = \max(900,\ \text{round}(0{,}70 \times \text{BMR}))$$
$$\text{TDEE}_{\max} = \min(6500,\ \text{round}(2{,}80 \times \text{BMR}))$$

### 4.3 Tendência de Peso — EMA Robusta (`src/engine/weightTrend.ts`)

A tendência de peso é estritamente **causal** (o valor de ontem não muda retroativamente quando o usuário se pesa hoje) e resistente a picos transitórios de água/sódio/glicogênio.

**Regras matemáticas:**
1. **Inicialização ($t = 0$):**
   $$T_0 = W_{\text{primeiro}} \ ?? \ \text{profile.initialWeightKg}$$
2. **Dia SEM pesagem ($W_t = \text{null}$):**
   $$T_t = T_{t-1}$$
   Incrementa contador `daysSinceLastWeighIn`.
3. **Dia COM pesagem ($W_t \neq \text{null}$) após $\Delta t = \text{daysSinceLastWeighIn}$ dias ($\Delta t \ge 1$):**
   - Se $\Delta t > 14$ (hiato longo):
     $$\alpha_{\text{eff}} = 0{,}50$$
   - Caso contrário ($\Delta t \le 14$):
     $$\alpha_{\text{eff}} = \min\!\left(0{,}25,\ 1 - (1 - 0{,}10)^{\min(\Delta t,\ 3)}\right)$$
     *Valores concretos:* $\Delta t = 1 \Rightarrow \alpha_{\text{eff}} = 0{,}10$; $\Delta t = 2 \Rightarrow 0{,}19$; $\Delta t \ge 3 \Rightarrow 0{,}25$.
   - **Amortecimento Huber para picos isolados extremos:** se $\Delta t \le 2$ e o desvio instantâneo $|W_t - T_{t-1}| > 1{,}2\text{ kg}$ (pico típico de retenção hídrica pós-refeição rica em sódio/carboidrato), aplica-se atenuação adicional de $0{,}75\times$ sobre $\alpha_{\text{eff}}$ ($\alpha_{\text{eff}} \leftarrow \alpha_{\text{eff}} \times 0{,}75$), limitando o impacto de um salto de `+1,5 kg` em um único dia a apenas `+0,11 kg` na tendência.
   - **Atualização:**
     $$T_t = \alpha_{\text{eff}} \cdot W_t + (1 - \alpha_{\text{eff}}) \cdot T_{t-1}$$
   - Reseta `daysSinceLastWeighIn = 0`.

### 4.4 Balanço Energético e TDEE Dinâmico (`src/engine/tdeeCalculator.ts`)

Para cada dia $t$ na linha do tempo contínua desde `startDate` até `endDate`:

1. **Classificação de elegibilidade alimentar do dia (`dayStatus`):**
   - Se existe `dayLog` com `status === 'fasting'`: `includedInTdeeCalc = true` (`calories = soma(entries)`, geralmente `0`).
   - Se existe `dayLog` com `status === 'incomplete'`: `includedInTdeeCalc = false`.
   - Se não há `dayLog` explícito e há pelo menos 1 `FoodLogEntry` no dia (com `soma(calories) > 0`): `dayStatus = 'complete'`, `includedInTdeeCalc = true`.
   - Caso contrário (0 registros e não marcado como jejum): `dayStatus = 'unlogged'`, `includedInTdeeCalc = false`.

2. **Avaliação da janela móvel de 14 dias ($[t - 13,\ t]$):**
   - Necessita pelo menos 14 dias decorridos desde o primeiro registro (`dayIndex >= 14`). Antes disso, `confidence = 'bootstrapping'` e $\text{TDEE}_t = \text{TDEE}_{t-1} = \text{TDEE}_{\text{bootstrap}}$.
   - Conte na janela $[t - 13,\ t]$:
     - $n_{\text{food}}$ = quantidade de dias com `includedInTdeeCalc === true`.
     - $n_{\text{weight}}$ = quantidade de dias com `scaleWeightKg !== null`.
     - `hasEarlyWeighIn` = existe pesagem nos primeiros 7 dias da janela ($[t - 13,\ t - 7]$) ou tendência ancorada em $t - 14$.
     - `hasRecentWeighIn` = existe pesagem nos últimos 7 dias da janela ($[t - 6,\ t]$).
   - **Fator de confiança $c$:**
     - Se $n_{\text{food}} \ge 10$ e $n_{\text{weight}} \ge 5$ e `hasRecentWeighIn`: `confidence = 'high'`, $c = 1{,}0$.
     - Senão se $n_{\text{food}} \ge 7$ e $n_{\text{weight}} \ge 3$ e `hasRecentWeighIn`: `confidence = 'medium'`, $c = 0{,}5$.
     - Senão: `confidence = 'low'`, $c = 0{,}0$ (TDEE não sofre atualização nesse dia).

3. **Equação de Balanço Energético (quando $c > 0$):**
   - Variação da tendência de peso em 14 dias:
     $$\Delta T_{14} = T_t - T_{t-14}$$
   - Balanço energético diário implícito (kcal/dia):
     $$EB_{\text{daily}} = \frac{\Delta T_{14} \times 7700}{14}$$
   - Ingestão média diária nos dias válidos da janela:
     $$\bar{C}_{14} = \frac{1}{n_{\text{food}}} \sum_{d \in V_{14}} C_d$$
   - TDEE bruto instantâneo:
     $$\text{TDEE}_{\text{raw}}(t) = \bar{C}_{14} - EB_{\text{daily}}$$
   - Passo diário suavizado com clamping:
     $$\delta_t = \text{clamp}\!\Big(c \cdot \beta \cdot \big(\text{TDEE}_{\text{raw}}(t) - \text{TDEE}_{t-1}\big),\ -25,\ +25\Big)$$
     $$\text{TDEE}_t = \text{clamp}\!\Big(\text{TDEE}_{t-1} + \delta_t,\ \text{TDEE}_{\min},\ \text{TDEE}_{\max}\Big)$$

### 4.5 Pseudocódigo Completo do Pipeline (`src/engine/index.ts`)

```ts
function computeAdaptiveState(input: {
  profile: UserProfile;
  weightLogs: WeightLog[];
  foodLogs: FoodLogEntry[];
  dayLogs: DayLog[];
  checkIns: CheckInRecord[];
  today: DateKey;
}): AdaptiveEngineOutput {
  const bmr = calculateBmr(input.profile, currentYear(input.today));
  const tdeeMin = Math.max(900, Math.round(bmr * 0.70));
  const tdeeMax = Math.min(6500, Math.round(bmr * 2.80));

  const startDate = earliestDateKey([
    dateKeyFromIso(input.profile.createdAt),
    firstDate(input.weightLogs),
    firstDate(input.foodLogs),
    input.today,
  ]);
  const dates = enumerateDateRange(startDate, input.today);

  // Indexar logs por DateKey em O(N)
  const weightMap = indexByDate(input.weightLogs);
  const foodTotalsMap = aggregateFoodLogsByDate(input.foodLogs);
  const dayLogMap = indexByDate(input.dayLogs);

  const timeline: DailyEnginePoint[] = [];
  let prevTrend = weightMap.get(startDate)?.weightKg ?? input.profile.initialWeightKg;
  let prevTdee = input.profile.bootstrapTdee;
  let daysSinceWeighIn = weightMap.has(startDate) ? 0 : 1;

  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    const scaleWeightKg = weightMap.get(date)?.weightKg ?? null;

    // 1. Weight Trend EMA
    let trendWeightKg = prevTrend;
    if (i === 0 && scaleWeightKg !== null) {
      trendWeightKg = scaleWeightKg;
      daysSinceWeighIn = 0;
    } else if (scaleWeightKg !== null) {
      const dt = Math.max(1, daysSinceWeighIn);
      let alpha = dt > 14 ? 0.50 : Math.min(0.25, 1 - Math.pow(1 - 0.10, Math.min(dt, 3)));
      if (dt <= 2 && Math.abs(scaleWeightKg - prevTrend) > 1.2) {
        alpha *= 0.75;
      }
      trendWeightKg = alpha * scaleWeightKg + (1 - alpha) * prevTrend;
      daysSinceWeighIn = 0;
    } else {
      daysSinceWeighIn += 1;
    }

    // 2. Status alimentar do dia
    const totals = foodTotalsMap.get(date) ?? ZERO_TOTALS;
    const explicitStatus = dayLogMap.get(date)?.status;
    let dayStatus: DailyEnginePoint['dayStatus'];
    let includedInTdeeCalc: boolean;

    if (explicitStatus === 'fasting') {
      dayStatus = 'fasting';
      includedInTdeeCalc = true;
    } else if (explicitStatus === 'incomplete') {
      dayStatus = 'incomplete';
      includedInTdeeCalc = false;
    } else if (totals.entryCount > 0) {
      dayStatus = 'complete';
      includedInTdeeCalc = true;
    } else {
      dayStatus = 'unlogged';
      includedInTdeeCalc = false;
    }

    // 3. TDEE na janela móvel de 14 dias
    let confidence: TdeeConfidence = 'bootstrapping';
    let rawTdee: number | null = null;
    let estimatedTdee = prevTdee;

    if (i >= 14) {
      const windowSlice = timeline.slice(i - 13, i); // 13 dias anteriores + dia atual
      const windowValidCalories: number[] = [];
      let weighInsCount = scaleWeightKg !== null ? 1 : 0;
      let hasRecentWeighIn = scaleWeightKg !== null;

      if (includedInTdeeCalc) windowValidCalories.push(totals.calories);

      for (let j = 0; j < windowSlice.length; j++) {
        const pt = windowSlice[j];
        if (pt.includedInTdeeCalc) windowValidCalories.push(pt.caloriesConsumed);
        if (pt.scaleWeightKg !== null) {
          weighInsCount++;
          if (j >= 7) hasRecentWeighIn = true; // últimos 7 dias da janela
        }
      }

      let weightFactor = 0;
      if (windowValidCalories.length >= 10 && weighInsCount >= 5 && hasRecentWeighIn) {
        confidence = 'high';
        weightFactor = 1.0;
      } else if (windowValidCalories.length >= 7 && weighInsCount >= 3 && hasRecentWeighIn) {
        confidence = 'medium';
        weightFactor = 0.5;
      } else {
        confidence = 'low';
        weightFactor = 0;
      }

      if (weightFactor > 0) {
        const trend14DaysAgo = timeline[i - 14].trendWeightKg;
        const deltaTrendKg = trendWeightKg - trend14DaysAgo;
        const dailyEnergyBalance = (deltaTrendKg * 7700) / 14;
        const avgIntake = mean(windowValidCalories);
        rawTdee = avgIntake - dailyEnergyBalance;

        const rawDelta = weightFactor * 0.15 * (rawTdee - prevTdee);
        const clampedDelta = clamp(rawDelta, -25, 25);
        estimatedTdee = clamp(prevTdee + clampedDelta, tdeeMin, tdeeMax);
      }
    }

    timeline.push({
      date,
      scaleWeightKg,
      trendWeightKg: round2(trendWeightKg),
      caloriesConsumed: Math.round(totals.calories),
      proteinConsumed: round1(totals.protein),
      carbsConsumed: round1(totals.carbs),
      fatConsumed: round1(totals.fat),
      fiberConsumed: round1(totals.fiber),
      dayStatus,
      includedInTdeeCalc,
      rawTdee: rawTdee !== null ? Math.round(rawTdee) : null,
      estimatedTdee: Math.round(estimatedTdee),
      energyBalanceKcal: includedInTdeeCalc ? Math.round(totals.calories - estimatedTdee) : null,
      confidence,
    });

    prevTrend = trendWeightKg;
    prevTdee = estimatedTdee;
  }

  // ... montar sumário final e checar isCheckInDue (último check-in há >= 7 dias e hoje >= checkInDay)
}
```

### 4.6 Motor de Check-In Semanal e Distribuição de Macros (`macroCalculator.ts` & `checkInEngine.ts`)

#### Cálculo de Calorias Alvo
1. Taxa semanal em kg:
   $$\text{weeklyRateKg} = T_{\text{atual}} \times \frac{\text{weeklyRatePercent}}{100}$$
   *(Para `maintain`, `weeklyRatePercent = 0`. Se `maintenanceAnchorKg` estiver definido e $|T_{\text{atual}} - W_{\text{anchor}}| > 0{,}015 \cdot W_{\text{anchor}}$, aplica-se micro-correção de $\pm 100\text{ kcal}$ em direção à âncora.)*
2. Ajuste calórico diário requerido:
   $$\Delta C_{\text{goal}} = \text{weeklyRateKg} \times 1100 \quad \left(\text{pois } \frac{7700}{7} = 1100\right)$$
3. Piso calórico de segurança:
   $$C_{\text{floor}} = \begin{cases} 1200 & \text{se } \text{sex} = \text{'female'} \\ 1500 & \text{se } \text{sex} = \text{'male'} \\ 1350 & \text{se } \text{sex} = \text{'other'} \end{cases}$$
4. Calorias alvo finais:
   $$C_{\text{bruto}} = \text{TDEE}_{\text{atual}} + \Delta C_{\text{goal}}$$
   $$C_{\text{target}} = \text{round}_{10}\!\left(\max(C_{\text{floor}},\ C_{\text{bruto}})\right)$$
   - `hitCalorieFloor = C_bruto < C_floor`
   - `aggressiveDeficitWarning = (goalType === 'lose') && (TDEE_atual - C_target > Math.min(1000, 0.25 * TDEE_atual))`

#### Peso de Referência para Proteína (Proteção contra Superestimativa em IMC Alto)
Se o IMC ($W / (H/100)^2$) exceder `30`, calcula-se um peso ajustado para evitar prescrições irreais de proteína:
$$W_{\text{bmi25}} = 25 \times \left(\frac{H}{100}\right)^2$$
$$W_{\text{ref}} = \begin{cases} T_{\text{atual}} & \text{se } \text{IMC} \le 30 \\ W_{\text{bmi25}} + 0{,}25 \times (T_{\text{atual}} - W_{\text{bmi25}}) & \text{se } \text{IMC} > 30 \end{cases}$$

#### Tabela de Distribuição de Macronutrientes

| Preferência (`MacroPreference`) | Proteína (`g/kg` de $W_{\text{ref}}$) | Gordura Alvo | Carboidratos |
| :--- | :--- | :--- | :--- |
| `balanced` | `1.8` (`2.0` em `lose`) | `max(0.75 * W_ref, 25% kcal / 9)` | Restante das kcal (`/ 4`) |
| `high_protein` | `2.2` (`2.4` em `lose`) | `max(0.70 * W_ref, 22% kcal / 9)` | Restante das kcal (`/ 4`) |
| `low_carb` | `2.0` (`2.2` em `lose`) | `max(1.00 * W_ref, 38% kcal / 9)` | Restante (teto de `min(restante, 25% kcal / 4)`, sobra vai para gordura) |
| `low_fat` | `1.9` (`2.1` em `lose`) | `max(0.55 * W_ref, 18% kcal / 9)` (mínimo `35g`) | Restante das kcal (`/ 4`) |

**Regra de invariante calórica:**
- Se `proteinGrams * 4 + fatGrams * 9 > C_target` (ex.: usuário de estatura alta no piso calórico):
  1. Reduz gordura até o piso absoluto `max(35, 0.5 * W_ref)`.
  2. Se ainda exceder, reduz proteína até o piso mínimo `1.2 * W_ref`.
  3. Define `carbsGrams = max(0, round((C_target - P*4 - F*9) / 4))`.
- **Fibras:** `clamp(round((C_target / 1000) * 14), 20, 45)` gramas/dia.
- **Água:** `round50(clamp(T_atual * 35, 1800, 4500))` ml/dia.

### 4.7 Matriz de Casos de Borda e Suíte Obrigatória de Testes (`Vitest`)

| Cenário de Borda | Comportamento Esperado | Teste Vitest Obrigatório |
| :--- | :--- | :--- |
| **1. Bootstrap (Dias 1–13)** | Mantém `bootstrapTdee`, `confidence === 'bootstrapping'`, sem saltos por água inicial | `tdeeCalculator.test.ts`: 10 dias de déficit não alteram TDEE ainda |
| **2. Déficit constante (28–42 dias)** | Usuário com TDEE real `2500`, comendo `2000`, perdendo `0.454 kg/sem` partindo de bootstrap errado (`2200`) converge para `2500 ± 60 kcal` | `tdeeCalculator.test.ts`: convergência verificada com tolerância exata |
| **3. Platô metabólico** | TDEE inicial `2500`, consumo `2000`, peso estagna por 28 dias -> TDEE cai suavemente em direção a `2000`, Check-In reduz meta respeitando piso | `tdeeCalculator.test.ts` + `checkInEngine.test.ts` |
| **4. Pico de retenção (+1,5 kg em 1 dia)** | Peso sobe `+1,5 kg` no dia 20 e volta ao normal nos dias 21–22 -> EMA sobe `< 0,20 kg` e TDEE varia `< 25 kcal` | `weightTrend.test.ts` + `tdeeCalculator.test.ts` |
| **5. 4 dias seguidos sem pesagem** | Tendência mantém-se estável no gap; ao retornar no 5º dia, $\alpha_{\text{eff}} = 0{,}25$, sem `NaN` nem salto abrupto | `weightTrend.test.ts` |
| **6. 2 dias sem registrar comida (`unlogged`)** | Excluídos do denominador de $\bar{C}_{14}$; TDEE permanece estável (não despenca por zeros falsos) | `tdeeCalculator.test.ts` |
| **7. Dia `incomplete` vs dia `fasting`** | `incomplete` é excluído do denominador; `fasting` (0 kcal) **entra** no denominador reduzindo $\bar{C}_{14}$ corretamente | `tdeeCalculator.test.ts` |
| **8. Hiato de 20 dias sem usar o app** | `confidence === 'low'`, TDEE congelado durante hiato; ao retornar, EMA reancora com $\alpha = 0{,}50$ | `weightTrend.test.ts` + `tdeeCalculator.test.ts` |
| **9. Piso calórico e limites fisiológicos** | Déficit extremo nunca prescreve `< 1200 kcal` (F) / `< 1500 kcal` (M); TDEE sempre dentro de `[TDEE_min, TDEE_max]` | `checkInEngine.test.ts` + `macroCalculator.test.ts` |
| **10. Invariante de macros (4 perfis)** | Para `balanced`, `high_protein`, `low_carb`, `low_fat`: `|4P + 4C + 9F - targetCalories| <= 15` e gordura `>= 35g` | `macroCalculator.test.ts` |

---

## 5. Estratégia de Câmera, Barcode e OCR (Padrão ANVISA)

Todo o módulo `src/features/scanner/` é carregado via **dynamic import (`React.lazy`)** para manter o bundle inicial abaixo de ~200 KB gzipped.

### 5.1 Pipeline de Captura de Câmera e Fallbacks Cross-Browser (`cameraUtils.ts`)

1. **Verificação de contexto seguro:**
   - Checar `window.isSecureContext && !!navigator.mediaDevices?.getUserMedia`. Em HTTP não-localhost ou navegadores sem câmera, exibir imediatamente o modo de **Upload/Foto da Galeria** (`<input type="file" accept="image/*" capture="environment">`) ou **Digitação manual do EAN**.
2. **Constraints otimizadas:**
   ```ts
   const constraints: MediaStreamConstraints = {
     audio: false,
     video: {
       facingMode: { ideal: 'environment' },
       width: { ideal: 1280 },
       height: { ideal: 720 },
     },
   };
   ```
   - Em caso de `OverconstrainedError` (comum em alguns Androids antigos e webcams desktop), fazer retry automático com `{ video: true, audio: false }`.
3. **Requisitos obrigatórios do `<video>` (crítico para iOS Safari):**
   - Sempre renderizar `<video playsInline muted autoPlay />`. Sem `playsInline` e `muted`, o iOS Safari abre player fullscreen ou bloqueia autoplay.
4. **Controle de lanterna (Torch):**
   - Checar `const caps = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean }`. Exibir botão de flash apenas se `caps?.torch === true`.
5. **Liberação garantida de hardware:**
   - Sempre executar `stream.getTracks().forEach((t) => t.stop())` em `useEffect` cleanup, ao fechar modal e no evento `document.addEventListener('visibilitychange', ...)` quando `document.hidden === true`.
6. **Mapeamento de erros para UX amigável (PT-BR):**
   - `NotAllowedError` / `PermissionDeniedError`: instrução visual de como habilitar a câmera nas configurações do navegador (Safari / Chrome) + botão alternativo "Digitar código" ou "Enviar foto".
   - `NotFoundError`: "Nenhuma câmera encontrada neste dispositivo" + fallback manual/upload.
   - `NotReadableError`: "A câmera está sendo usada por outro aplicativo. Feche-o e tente novamente."

### 5.2 Leitor de Código de Barras (`BarcodeScannerModal.tsx`)

1. **Estratégia Dual-Engine:**
   - **Engine A (Nativa — Chrome Android / Edge / macOS):** verifica `'BarcodeDetector' in window` e `await BarcodeDetector.getSupportedFormats()` contendo `'ean_13'`. Loop leve em `requestAnimationFrame` throttled para 10 FPS (`100ms`).
   - **Engine B (Fallback Universal — iOS Safari / Firefox):** carrega `@zxing/browser` com `DecodeHintType.POSSIBLE_FORMATS` restrito a `[EAN_13, EAN_8, UPC_A, UPC_E, CODE_128]` para decodificação rápida em mobile.
2. **Validação de dígito verificador EAN-13/EAN-8:** antes de disparar requisição de rede, validar o checksum do EAN (evita falsos positivos por desfoque).
3. **Fluxo de Resolução do Código:**
   ```text
   EAN Lido -> [1. Busca Dexie foods.where('barcode').equals(code)]
                  ├─ Encontrou? -> Abre FoodPortionModal imediatamente (100% offline!)
                  └─ Não encontrou -> [2. Se navigator.onLine: GET br.openfoodfacts.org/api/v2/product/{code}.json]
                                         ├─ status === 1 -> Normaliza via Zod -> Salva no Dexie -> Abre FoodPortionModal
                                         └─ Não encontrado ou offline -> Abre CustomFoodModal pré-preenchido com `barcode`
                                            + botão de destaque "Escanear Tabela Nutricional (OCR)"
   ```
   *Nota técnica:* não enviar header `User-Agent` em `fetch()` do navegador (é header proibido pela spec Fetch e gera aviso/erro CORS); enviar `fields=code,product_name,product_name_pt,brands,serving_size,serving_quantity,nutriments` na query string.

### 5.3 Scanner de Tabela Nutricional — OCR + Parser ANVISA (`LabelOcrModal.tsx`, `imagePreprocess.ts`, `anvisaParser.ts`)

#### Pipeline de Pré-processamento em Canvas (`imagePreprocess.ts`)
1. Captura frame do `<video>` (recortando para o retângulo guia central — ROI) ou carrega `File` escolhido pelo usuário.
2. Redimensiona mantendo proporção para largura máxima de `1400px` (equilíbrio ótimo entre nitidez de fonte pequena e tempo de OCR `< 3s` no celular).
3. Converte para escala de cinza: $Y = 0{,}299R + 0{,}587G + 0{,}114B$.
4. **Stretching de contraste por percentil (2%–98%):** expande o histograma para `[0, 255]`, corrigindo fotos com pouca luz ou brilho de embalagem plástica.
5. **Binarização opcional (Otsu global):** aplica limiar automático quando o modo "Alto Contraste" estiver ativo (toggle disponível na revisão caso a primeira tentativa falhe).

#### Execução do Tesseract.js em Web Worker (`OcrWorkerService.ts`)
- Lazy import de `tesseract.js`.
- Cria worker com idioma `'por'` (`createWorker('por', 1, { logger })`), reutilizando a instância enquanto o modal estiver aberto e finalizando (`worker.terminate()`) após inatividade ou fechamento para liberar RAM no mobile.
- Emite progresso em tempo real (`status` + `progress 0..100%`) na UI: *"Baixando dicionário PT-BR (apenas 1ª vez)... 64%"* -> *"Lendo tabela nutricional... 88%"*.
- Regra Workbox `CacheFirst` no `vite-plugin-pwa` para URLs `*.traineddata.gz` e workers do Tesseract, tornando o OCR utilizável offline após o primeiro uso.

#### Parser Regex Padrão ANVISA (`anvisaParser.ts`)

Cobre tanto o **novo padrão ANVISA (RDC 429/2020)** — que traz obrigatoriamente coluna **`100 g` / `100 ml`** e coluna **`porção (X g)`** — quanto o **padrão legado (RDC 360/2003)** — apenas por porção.

1. **Pré-normalização de ruído comum de OCR:**
   - Unificar quebras de linha `\r\n` -> `\n`; normalizar espaços múltiplos.
   - Corrigir vírgulas decimais brasileiras: `(\d),(\d)` -> `$1.$2`.
   - Corrigir confusões típicas de OCR dentro de tokens numéricos: `O`/`o` adjacente a dígitos -> `0`; `l`/`I` entre dígitos -> `1`; `kca[lI1]` -> `kcal`; `mq` -> `mg`.
2. **Detecção de Porção e Layout de Colunas:**
   - Porção: `/por[cç][aã]o\s*(?:de)?\s*:?\s*(\d+(?:\.\d+)?)\s*(g|ml)\b/i` ou `/\b(\d+(?:\.\d+)?)\s*(g|ml)\s*\([^)]+\)/i`.
   - Detecção de coluna `100 g`/`100 ml`: `/\b100\s*(g|ml)\b/i`.
   - Quando a linha de um nutriente contém **dois valores numéricos seguidos antes do `%VD`** (ex.: `Carboidratos 52 g 15 g 5%` ou `Proteínas 12 3,6 7`), se `has100gHeader === true`, o **primeiro número** é o valor `por 100g` e o segundo é o valor `por porção`! Caso haja apenas um número por linha, assume-se valor `por porção` e normaliza-se para `100g` via `(valor / porcaoGrams) * 100`.
3. **Expressões Regulares por Nutriente:**
   ```ts
   export const ANVISA_PATTERNS = {
     servingSize: /por[cç][aã]o(?:\s+de)?\s*:?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i,
     has100gColumn: /\b100\s*(g|ml)\b/i,
     caloriesKcal: /(?:valor\s+energ[eé]tico|energia|calorias)[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*(?:kcal)?(?:\s*[\/=]|\s+\d+\s*kj|\s+(\d+(?:[.,]\d+)?))?/i,
     caloriesKjFallback: /(?:valor\s+energ[eé]tico|energia)[^\n]{0,40}?(\d+(?:[.,]\d+)?)\s*kj\b/i,
     carbs: /carboidratos?(?:\s+totais)?[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*g?(?:\s+(\d+(?:[.,]\d+)?)\s*g?)?/i,
     protein: /prote[ií]nas?[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*g?(?:\s+(\d+(?:[.,]\d+)?)\s*g?)?/i,
     totalFat: /gorduras?\s+totais[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*g?(?:\s+(\d+(?:[.,]\d+)?)\s*g?)?/i,
     saturatedFat: /gorduras?\s+saturadas?[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*g?(?:\s+(\d+(?:[.,]\d+)?)\s*g?)?/i,
     fiber: /fibras?\s+alimentar(?:es)?[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*g?(?:\s+(\d+(?:[.,]\d+)?)\s*g?)?/i,
     sodium: /s[oó]dio[^\n\d]{0,25}(\d+(?:[.,]\d+)?)\s*(?:mg)?(?:\s+(\d+(?:[.,]\d+)?)\s*(?:mg)?)?/i,
   } as const;
   ```
   - Fallback de energia: se `kcal` não for detectado mas `kJ` sim, converter `Math.round(kj / 4.184)`.
   - Conversão de texto "não contém" / "zero" / "0,0": interpretar como `0`.
4. **Validação Cruzada (Sanity Check) na Tela de Revisão Editável:**
   - Sempre abrir o formulário de revisão antes de salvar no Dexie (nunca salvar cegamente!).
   - Calcular `macroCalories = protein * 4 + carbs * 4 + fat * 9`.
   - Se `calories > 0` e `Math.abs(macroCalories - calories) / Math.max(calories, 1) > 0.25`, exibir aviso amarelo amigável: *"As calorias lidas (X kcal) diferem da soma dos macros (~Y kcal). Revise os números destacados."*
   - Permitir alternar na tela de revisão entre *"Valores inseridos são por 100g"* e *"Valores inseridos são por porção (X g)"* com recálculo instantâneo.

---

## 6. Roadmap de Implementação em Fases (Fase 0 até Fase 7)

---

### Fase 0: Setup do Projeto, Vite, Tailwind v4, PWA, Vitest e Config de Deploy

#### Objetivo
Inicializar o repositório React + TypeScript (`strict`), Tailwind CSS v4, Vitest, PWA instalável com ícones reais gerados a partir de SVG, e configurações completas de deploy para Vercel e GitHub Pages.

#### Arquivos a Criar / Alterar
- `package.json`
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
- `vite.config.ts`
- `vitest.config.ts`
- `index.html`
- `vercel.json`
- `.github/workflows/deploy-pages.yml`
- `.gitignore`
- `public/icon.svg`
- `scripts/generate-icons.mjs` (gera `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon.png`)
- `src/index.css`
- `src/main.tsx`
- `src/App.tsx`
- `src/utils/date.ts`, `src/utils/units.ts`, `src/utils/text.ts`
- `src/utils/__tests__/date.test.ts`

#### Detalhamento Técnico
1. Configurar `tsconfig.json` com `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"noFallthroughCasesInSwitch": true`, `"noUncheckedIndexedAccess": true` e alias `@/` -> `./src/`.
2. Configurar `vite.config.ts`:
   - `base: process.env.VITE_BASE_PATH || './'`
   - Plugins: `react()`, `tailwindcss()`, `VitePWA({ registerType: 'prompt', includeAssets: ['icon.svg', 'apple-touch-icon.png'], manifest: { name: 'MacroPulse — Nutrição Adaptativa', short_name: 'MacroPulse', theme_color: '#090B10', background_color: '#090B10', display: 'standalone', orientation: 'portrait-primary', lang: 'pt-BR', icons: [...] }, workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'], runtimeCaching: [/* Open Food Facts NetworkFirst + Tesseract traineddata CacheFirst */] } })`.
   - `build.rollupOptions.output.manualChunks` separando `vendor-react`, `vendor-dexie`, `vendor-recharts`.
3. Criar `public/icon.svg` (emblema minimalista dark `#090B10` com pulso/anel `#2DD4BF`) e executar `node scripts/generate-icons.mjs` (usando `sharp` ou `canvas`/`resvg` como devDependency ou gerador PNG puro em Node) para gerar os 4 PNGs válidos com dimensões exatas.
4. Criar utilitários puros fundamentais (`src/utils/date.ts`, `src/utils/units.ts`, `src/utils/text.ts`) e testar `date.ts` (garantindo ausência de bugs de fuso horário UTC-3).
5. Criar `vercel.json` (headers `Cache-Control` para assets imutáveis e `sw.js` com `no-cache`) e `.github/workflows/deploy-pages.yml` usando `actions/upload-pages-artifact` e `actions/deploy-pages` com `VITE_BASE_PATH: "/${{ github.event.repository.name }}/"`.

#### Checklist de Validação (Definition of Done — Fase 0)
- [x] `npm install` conclui sem erros ou conflitos de peer dependencies.
- [x] `npx tsc --noEmit` passa com 0 erros em modo `strict`.
- [x] `npm run test` executa `src/utils/__tests__/date.test.ts` com 100% de aprovação.
- [x] `npm run build` gera `dist/` contendo `manifest.webmanifest`, `sw.js` e todos os 4 ícones PNG válidos.
- [x] `VITE_BASE_PATH=/macropulse/ npm run build` gera caminhos relativos/prefixados corretamente para GitHub Pages.

---

### Fase 1: Camada de Dados (Dexie), Seed de Alimentos Brasileiros (TACO/TBCA) e Backup/Restore JSON + CSV

#### Objetivo
Implementar toda a persistência local-first com `Dexie.js`, o banco inicial offline com ~130 alimentos brasileiros (TACO/TBCA), todos os repositórios tipados e o serviço completo de Backup/Restore JSON (com validação Zod) e Exportação CSV.

#### Arquivos a Criar / Alterar
- `src/types/domain.ts`
- `src/types/engine.ts`
- `src/types/backup.ts`
- `src/data/tacoSeed.json`
- `src/db/database.ts`
- `src/db/seed.ts`
- `src/db/repositories/profileRepo.ts`
- `src/db/repositories/foodRepo.ts`
- `src/db/repositories/foodLogRepo.ts`
- `src/db/repositories/weightRepo.ts`
- `src/db/repositories/checkInRepo.ts`
- `src/utils/csv.ts`
- `src/db/backupService.ts`
- `src/db/__tests__/foodRepo.test.ts`
- `src/db/__tests__/backupService.test.ts`

#### Detalhamento Técnico
1. **`src/data/tacoSeed.json`:** criar catálogo curado com **pelo menos 120 alimentos brasileiros reais** baseados na Tabela TACO/TBCA, cobrindo:
   - Cereais/Tubérculos (arroz branco/integral, feijão carioca/preto, cuscuz de milho, tapioca, pão francês, pão de forma integral, aveia, batata inglesa/doce, mandioca, macarrão, farofa, granola).
   - Proteínas (peito de frango grelhado, sobrecoxa, patinho moído, contrafilé, acém, lombo suíno, tilápia, salmão, sardinha, atum em água, ovo cozido/mexido/frito, clara de ovo, tofu, PTS, whey concentrado/isolado).
   - Laticínios (leite integral/desnatado/semidesnatado, iogurte natural integral/desnatado, queijo minas frescal, muçarela, queijo prato, cottage, ricota, requeijão tradicional/light).
   - Frutas (banana prata/nanica, maçã, mamão papaia/formosa, laranja, abacate, manga, melancia, morango, uva, abacaxi, pera, goiaba, açaí puro/com xarope).
   - Vegetais/Legumes (alface, tomate, brócolis, couve-flor, cenoura, abobrinha, beterraba, cebola, pepino, couve refogada, espinafre).
   - Gorduras/Oleaginosas/Extras (azeite de oliva, manteiga, pasta de amendoim, castanha-do-pará, castanha de caju, amendoim torrado, chia, linhaça, açúcar, mel, achocolatado, chocolate 70%, café coado, água de coco, suco de laranja).
   - Cada item com `per100g` (kcal, P, C, G, fibra, sódio) e `servingSizes` práticos em português (ex.: `100g`, `1 colher de sopa`, `1 concha média`, `1 unidade média`, `1 fatia`).
2. **`src/db/seed.ts`:** função idempotente `ensureTacoSeedLoaded()` que verifica se a seed já foi inserida (via contagem de `source === 'taco'`) e faz `bulkPut` pré-computando `normalizedName` e `searchTokens`.
3. **`src/db/repositories/foodRepo.ts`:**
   - Busca offline instantânea com normalização de acentos (`"feijao"` encontra `"Feijão carioca cozido"`, `"pao frances"` encontra `"Pão francês"`), tolerância a 1 erro de digitação (Levenshtein `<= 1` em tokens `>= 4` caracteres) e ordenação por relevância (`Favoritos > Recentes > Custom/Receitas > TACO > Cache OFF`).
   - Cálculo automático de nutrientes por `100g` para receitas (`source === 'recipe'`) a partir da soma dos ingredientes dividida por `recipeFinalWeightGrams` (ou soma dos pesos dos ingredientes se não informado) + porção automática `"1 porção (Xg)"`.
4. **`src/db/backupService.ts`:**
   - `exportBackupJson()`: gera `BackupEnvelopeV1` validado e dispara download `macropulse-backup-YYYY-MM-DD.json`.
   - `validateAndImportBackupJson(rawText, mode: 'replace' | 'merge')`: valida rigorosamente via schema Zod; em caso de JSON inválido/corrompido, rejeita antes de tocar no banco; executa dentro de `db.transaction('rw', ...)` para atomicidade total.
   - `exportHistoryCsv()`: gera CSVs (resumo diário + logs detalhados + pesagens) com BOM UTF-8 (`\uFEFF`) e separador compatível com Excel.
   - `resetAllUserData()`: limpa todas as tabelas e reexecuta `ensureTacoSeedLoaded()`.

#### Checklist de Validação (Definition of Done — Fase 1)
- [x] `tacoSeed.json` contém `>= 120` alimentos válidos sem `NaN`, valores negativos ou IDs duplicados.
- [x] `src/db/__tests__/foodRepo.test.ts` valida seed idempotente, busca sem acento, tolerância a typos, ranking de favoritos/recentes e criação de receita com redução de peso pós-cocção.
- [x] `src/db/__tests__/backupService.test.ts` valida round-trip completo Export -> Reset -> Import (restaurando 100% dos registros), rejeição de JSON malformado via Zod e geração de CSV com acentos preservados.
- [x] `npx tsc --noEmit`, `npm run test` e `npm run build` passam 100%.

---

### Fase 2: Motor Matemático (`tdeeEngine`) + Suíte Completa de Testes Unitários

#### Objetivo
Implementar integralmente o motor adaptativo especificado na Seção 4 em código puro TypeScript e cobrir todos os 10 cenários da matriz de casos de borda com testes unitários rigorosos no Vitest.

#### Arquivos a Criar / Alterar
- `src/engine/constants.ts`
- `src/engine/bmr.ts`
- `src/engine/weightTrend.ts`
- `src/engine/tdeeCalculator.ts`
- `src/engine/macroCalculator.ts`
- `src/engine/checkInEngine.ts`
- `src/engine/index.ts`
- `src/engine/__tests__/bmr.test.ts`
- `src/engine/__tests__/weightTrend.test.ts`
- `src/engine/__tests__/tdeeCalculator.test.ts`
- `src/engine/__tests__/macroCalculator.test.ts`
- `src/engine/__tests__/checkInEngine.test.ts`

#### Detalhamento Técnico
1. Implementar exatamente as equações da Seção 4 (Mifflin-St Jeor, EMA robusta com Huber damping para picos de retenção e adaptação de gaps, janela móvel de 14 dias com 4 status alimentares, clamping diário $\pm 25\text{ kcal}$ e global `[TDEE_min, TDEE_max]`, distribuição de macros com ajuste de peso de referência para IMC > 30 e pisos de segurança).
2. **`src/engine/checkInEngine.ts`:**
   - Função `generateCheckInProposal(profile, adaptiveState, lastCheckIn)` que produz `CheckInProposal` incluindo texto explicativo dinâmico em português claro e empático (ex.: *"Nos últimos 14 dias, sua tendência de peso variou -0,48 kg com média de 2.020 kcal/dia. Seu gasto estimado foi calibrado de 2.450 para 2.490 kcal/dia (+40 kcal). Sua nova meta diária passa para 2.050 kcal."*).
   - Tratar explicitamente baixa confiança: quando `confidence === 'low'` ou `'bootstrapping'`, o Check-In explica que ainda faltam registros suficientes para recalibrar o TDEE e recomenda manter as metas atuais enquanto o usuário continua registrando.
3. Escrever testes determinísticos cobrindo todos os 10 cenários obrigatórios da Seção 4.7, incluindo simulações multi-semanas (28–42 dias) geradas por helpers de teste.

#### Checklist de Validação (Definition of Done — Fase 2)
- [x] Todos os arquivos em `src/engine/` possuem zero imports de `react`, `dexie` ou APIs do DOM.
- [x] `npm run test` executa todos os 5 arquivos de teste do `tdeeEngine` com 100% de aprovação (cobrindo déficit constante, platô metabólico, pico de +1,5 kg, 4 dias sem pesagem, 2 dias `unlogged`, `incomplete` vs `fasting`, pisos calóricos e os 4 perfis de macros).
- [x] `npx tsc --noEmit` e `npm run build` passam sem avisos ou erros.

---

### Fase 3: Design System, Shell Responsivo (Mobile + Desktop) e Onboarding

#### Objetivo
Construir a biblioteca interna de componentes UI (Dark Mode Premium), o Shell responsivo (BottomNav mobile + Sidebar desktop + QuickActionSheet), o sistema de toasts/offline e o fluxo completo de Onboarding salvando o perfil inicial no Dexie.

#### Arquivos a Criar / Alterar
- `src/index.css` (todos os tokens `@theme` da Seção 2.2, `tabular-nums`, scrollbars discretas, safe-area helpers)
- `src/components/ui/Button.tsx`
- `src/components/ui/Card.tsx`
- `src/components/ui/Input.tsx`
- `src/components/ui/Modal.tsx` (bottom-sheet em `< 768px`, dialog centralizado em `>= 768px`, foco acessível e fechamento com `Esc`)
- `src/components/ui/Badge.tsx`
- `src/components/ui/ProgressBar.tsx`
- `src/components/ui/RingProgress.tsx`
- `src/components/ui/SegmentedControl.tsx`
- `src/components/ui/EmptyState.tsx`
- `src/components/ui/Skeleton.tsx`
- `src/components/ui/ToastContainer.tsx`
- `src/hooks/useToast.ts`
- `src/hooks/usePwaUpdate.ts`
- `src/hooks/useAdaptiveState.ts`
- `src/components/layout/AppShell.tsx`
- `src/components/layout/BottomNav.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/components/layout/QuickActionSheet.tsx`
- `src/components/layout/OfflineBanner.tsx`
- `src/features/onboarding/OnboardingPage.tsx`
- `src/features/onboarding/OnboardingStepSummary.tsx`
- `src/App.tsx` (rotas completas + redirecionamento para `/onboarding` se `!profile?.onboardingCompleted`)

#### Detalhamento Técnico
1. **Onboarding em 4 passos:**
   - *Passo 1 — Sobre você:* Nome, sexo biológico, ano de nascimento, altura (cm), peso atual (suporta entrada em `kg` ou `lb`, salvando em `kg`) e nível de atividade com descrições práticas em português.
   - *Passo 2 — Seu objetivo:* Perder peso / Manter / Ganhar peso + slider de taxa semanal (em `% do peso/semana`, exibindo o equivalente exato em `kg/semana` ao vivo, com faixa recomendada destacada).
   - *Passo 3 — Preferência de Macros & Check-In:* Equilibrado / High Protein / Low Carb / Low Fat + escolha do dia da semana do Check-In + campo opcional "Já conheço meu gasto diário (TDEE)".
   - *Passo 4 — Seu Plano Inicial:* exibe TDEE inicial (Bootstrap), meta diária de calorias, P/C/G, fibras e água + breve explicação visual de como o algoritmo adaptativo vai refinar esse número nas próximas semanas. Ao confirmar, cria o `UserProfile` e o primeiro `WeightLog` do dia atual no Dexie, redirecionando para `/`.
2. **Garantia de inicialização:** no arranque do `App.tsx`, invocar `ensureTacoSeedLoaded()` exibindo skeleton discreto até pronto.

#### Checklist de Validação (Definition of Done — Fase 3)
- [x] Ao abrir o app pela primeira vez (IndexedDB vazio), usuário é direcionado ao Onboarding e consegue completá-lo em mobile (`375px`) e desktop (`1280px`) sem overflow horizontal.
- [x] Ao concluir o Onboarding, `UserProfile` e o `WeightLog` inicial são persistidos no Dexie e permanecem após recarregar a página.
- [x] BottomNav aparece apenas em `< 768px` com área de toque `>= 44px` e botão central `+` abrindo o `QuickActionSheet`; Sidebar aparece em `>= 768px`.
- [x] `npx tsc --noEmit`, `npm run test` e `npm run build` passam 100%.

---

### Fase 4: Diário Alimentar, Busca Híbrida (Offline + Open Food Facts), Receitas e Alimentos Customizados

#### Objetivo
Entregar a experiência de registro alimentar ultrarrápida com busca híbrida (catálogo offline TACO + Open Food Facts com cache local), Quick Add, criação de Alimentos Personalizados, Construtor de Receitas e cópia de refeições do dia anterior.

#### Arquivos a Criar / Alterar
- `src/services/openFoodFacts.ts`
- `src/hooks/useDailyNutrition.ts`
- `src/hooks/useFoodSearch.ts`
- `src/features/diary/DiaryPage.tsx`
- `src/features/diary/DateNavigator.tsx`
- `src/features/diary/StickyMacroBar.tsx`
- `src/features/diary/MealSection.tsx`
- `src/features/diary/FoodSearchModal.tsx`
- `src/features/diary/FoodPortionModal.tsx`
- `src/features/diary/QuickAddModal.tsx`
- `src/features/diary/CustomFoodModal.tsx`
- `src/features/diary/RecipeBuilderModal.tsx`
- `src/services/__tests__/openFoodFacts.test.ts`

#### Detalhamento Técnico
1. **`src/services/openFoodFacts.ts`:**
   - `searchOpenFoodFacts(query, signal)`: consulta `https://world.openfoodfacts.org/cgi/search.pl?search_terms=...&cc=br&lc=pt&search_simple=1&action=process&json=1&page_size=15&fields=code,product_name,product_name_pt,brands,serving_size,serving_quantity,nutriments`.
   - `fetchProductByBarcode(barcode, signal)`: consulta `https://br.openfoodfacts.org/api/v2/product/${barcode}.json` (com fallback para `world.openfoodfacts.org`).
   - Normalizador validado com Zod que converte respostas em `FoodItem` (`source: 'openfoodfacts'`), ignorando produtos sem nome ou sem dados calóricos mínimos, e salva automaticamente no Dexie quando o usuário seleciona/visualiza um produto para uso offline posterior.
2. **`DiaryPage.tsx`:**
   - Navegação de datas (`<`, `Hoje`, `>`, seletor de data) + menu discreto de status do dia (`Dia completo`, `Marcar como incompleto`, `Marcar como dia de jejum`) explicando em 1 linha o impacto no TDEE.
   - `StickyMacroBar`: fixa no topo ao rolar, mostrando calorias consumidas/restantes e mini-barras de P/C/G em estilo neutro em aderência.
   - 5 seções de refeição (`Café da Manhã`, `Almoço`, `Lanche`, `Jantar`, `Ceia`), cada uma com:
     - Total da refeição (kcal + P/C/G).
     - Botão `+` (abre `FoodSearchModal` já vinculado àquela refeição).
     - Botão `"Copiar de ontem"` (visível quando a refeição de ontem possui itens e a de hoje está vazia, ou no menu da seção).
     - Edição de quantidade em 1 toque e exclusão com Toast **"Desfazer"**.
3. **`FoodSearchModal.tsx`:**
   - Input com auto-focus, abas rápidas (`Todos`, `Recentes`, `Favoritos`, `Meus Alimentos`, `Receitas`) e ícones de atalho direto na barra de busca para **Quick Add**, **Código de Barras** e **OCR de Rótulo** (conectados na Fase 5).
   - Resultados locais aparecem em `< 16ms`; resultados online do Open Food Facts carregam de forma assíncrona abaixo com seção dedicada `"Resultados online (Open Food Facts)"` e badge discreto quando offline.
4. **`RecipeBuilderModal.tsx`:**
   - Permite adicionar múltiplos ingredientes buscando do próprio catálogo, definir `recipeServingsCount` (ex.: 4 porções) e opcionalmente `recipeFinalWeightGrams` (ex.: peso final da panela após cozinhar). Mostra resumo ao vivo dos macros totais, por porção e por 100g.

#### Checklist de Validação (Definition of Done — Fase 4)
- [x] Busca offline encontra alimentos TACO sem acentos e com pequenos erros de digitação instantaneamente.
- [x] Busca online no Open Food Facts funciona com debounce + `AbortController`, sem travar a UI e sem quebrar quando offline.
- [x] Usuário consegue registrar alimento com porção prática (ex.: `2 colheres de sopa`), fazer Quick Add, favoritar alimento, criar alimento personalizado, criar receita e copiar refeição de ontem.
- [x] Excluir entrada oferece toast "Desfazer" funcional que restaura o item no Dexie.
- [x] `src/services/__tests__/openFoodFacts.test.ts` testa parsing de respostas reais/mockadas e fallback de campos ausentes.
- [x] `npx tsc --noEmit`, `npm run test` e `npm run build` passam 100%.

---

### Fase 5: Módulo de Câmera (Barcode EAN/UPC + OCR de Tabela Nutricional ANVISA em Web Worker)

#### Objetivo
Implementar o módulo lazy-loaded de visão computacional no navegador: leitor de código de barras (nativo + fallback ZXing) integrado ao Open Food Facts e scanner OCR de tabela nutricional padrão ANVISA rodando em Web Worker com pré-processamento em Canvas e revisão editável.

#### Arquivos a Criar / Alterar
- `src/features/scanner/cameraUtils.ts`
- `src/features/scanner/BarcodeScannerModal.tsx`
- `src/features/scanner/imagePreprocess.ts`
- `src/features/scanner/anvisaParser.ts`
- `src/features/scanner/OcrWorkerService.ts`
- `src/features/scanner/LabelOcrModal.tsx`
- `src/features/scanner/__tests__/anvisaParser.test.ts`
- Integração via `React.lazy` em:
  - `src/components/layout/QuickActionSheet.tsx`
  - `src/features/diary/FoodSearchModal.tsx`
  - `src/features/diary/CustomFoodModal.tsx`

#### Detalhamento Técnico
1. **`anvisaParser.ts` + suíte de testes:**
   - Implementar exatamente os padrões da Seção 5.3 cobrindo:
     - Rótulo novo ANVISA (RDC 429/2020) com 2 colunas (`100 g` e `30 g` + `%VD`).
     - Rótulo legado ANVISA (RDC 360/2003) apenas por porção (`Porção de 25g (2 colheres)`).
     - Rótulos com ruído real de OCR (vírgulas decimais, `kJ` sem `kcal`, `O` no lugar de `0`, linhas fora de ordem).
     - Validação cruzada calórica (`4P + 4C + 9F` vs `kcal`) retornando `warnings: string[]` e `confidenceByField`.
2. **`BarcodeScannerModal.tsx`:**
   - Suporte a `BarcodeDetector` nativo + fallback `@zxing/browser`.
   - Viewfinder com moldura animada, botão de lanterna (quando suportado), campo de entrada manual de EAN abaixo do visor e encerramento imediato da câmera ao detectar código ou fechar modal.
   - Se produto não for encontrado no Dexie nem no Open Food Facts, abre `CustomFoodModal` com o `barcode` preenchido e CTA em destaque `"Escanear Tabela Nutricional com OCR"`.
3. **`LabelOcrModal.tsx`:**
   - Oferece duas entradas: **Câmera ao vivo com moldura guia** (botão "Capturar Tabela") e **Escolher foto / Câmera nativa do celular** (`<input type="file" accept="image/*" capture="environment">`).
   - Executa `imagePreprocess.ts` em Canvas offscreen, exibe preview processado + barra de progresso do `OcrWorkerService.ts` e abre imediatamente a **tela de revisão editável** (nome, marca, modo 100g vs porção, todos os nutrientes ANVISA + alertas de consistência).
   - Ao salvar, grava o `FoodItem` no Dexie (`source: 'custom'`) e oferece registro imediato no diário.

#### Checklist de Validação (Definition of Done — Fase 5)
- [ ] `src/features/scanner/__tests__/anvisaParser.test.ts` passa com 100% de cobertura sobre rótulos RDC 429/2020 (2 colunas), RDC 360/2003 (1 coluna), conversão `kJ -> kcal`, ruído de OCR e alerta de divergência calórica.
- [ ] `npm run build` confirma nos logs do Rollup que `tesseract.js` e `@zxing/browser` estão em chunks separados (lazy-loaded) e **não** fazem parte do chunk `index-*.js`.
- [ ] Permissões negadas ou ambiente sem câmera exibem fallback limpo de digitação manual (Barcode) e upload de imagem (OCR) sem unhandled rejections.
- [ ] `npx tsc --noEmit`, `npm run test` e `npm run build` passam 100%.

---

### Fase 6: Peso & Medidas, Dashboard Completo, Painel de Analytics e Check-In Semanal

#### Objetivo
Completar o ciclo adaptativo visual: tela de Peso & Medidas, Dashboard "Hoje" rico em dados acionáveis, painel interativo de Analytics com Recharts (lazy-loaded), fluxo guiado de Check-In Semanal e tela completa de Configurações & Dados.

#### Arquivos a Criar / Alterar
- `src/features/weight/WeightPage.tsx`
- `src/features/weight/LogWeightModal.tsx`
- `src/features/dashboard/DashboardPage.tsx`
- `src/features/dashboard/TdeeHeroCard.tsx`
- `src/features/dashboard/MacrosOverviewCard.tsx`
- `src/features/dashboard/HydrationCard.tsx`
- `src/features/dashboard/WeightSnapshotCard.tsx`
- `src/features/analytics/AnalyticsPage.tsx` (carregada via `React.lazy`)
- `src/features/analytics/WeightTrendChart.tsx`
- `src/features/analytics/TdeeEvolutionChart.tsx`
- `src/features/analytics/CalorieIntakeChart.tsx`
- `src/features/analytics/EnergyBalanceChart.tsx`
- `src/features/checkin/CheckInModal.tsx`
- `src/features/checkin/CheckInHistoryList.tsx`
- `src/features/settings/SettingsPage.tsx`
- `src/features/settings/BackupSection.tsx`
- `src/features/settings/ManageCatalogModal.tsx`

#### Detalhamento Técnico
1. **Dashboard (`DashboardPage.tsx`):**
   - **Banner de Check-In Semanal:** exibido no topo sempre que `adaptiveState.isCheckInDue === true` (com opção de iniciar Check-In agora ou adiar para mais tarde).
   - **`TdeeHeroCard`:** mostra TDEE atual em destaque (`tabular-nums`), variação em 7d/14d, badge de confiança (`Aprendendo`, `Baixa`, `Média`, `Alta`) com tooltip explicativo, e micro-sparkline SVG dos últimos 14 dias.
   - **`MacrosOverviewCard`:** anel principal de calorias (consumido vs meta + restante neutro) + barras lineares para Proteína, Carboidrato, Gordura e Fibras.
   - **`HydrationCard`:** progresso de água do dia + botões de 1 toque `+250 ml`, `+500 ml` e `-250 ml`.
   - **`WeightSnapshotCard`:** última pesagem vs Tendência EMA + taxa semanal real vs taxa alvo + botão rápido `"Pesar hoje"`.
2. **Peso & Medidas (`WeightPage.tsx`):**
   - Input numérico otimizado (`inputMode="decimal"`) respeitando `profile.weightUnit` (`kg`/`lb`), campos opcionais de cintura (cm) e % gordura, lista cronológica editável/excluível mostrando peso na balança, tendência EMA calculada para aquele dia e diferença (`balança - tendência`).
3. **Analytics (`AnalyticsPage.tsx` — Lazy Loaded):**
   - Controle segmentado de período: `7d`, `30d`, `90d`, `Tudo`.
   - 4 gráficos `Recharts` com tooltips dark customizados e `tabular-nums`:
     1. **Peso na Balança vs Tendência EMA** (`ComposedChart`: linha suave `#2DD4BF` para EMA + pontos translúcidos para pesagens reais).
     2. **Evolução do TDEE** (`AreaChart` com gradiente sutil `#2DD4BF`, exibindo bootstrap tracejado quando em período inicial).
     3. **Ingestão Calórica vs Meta** (`BarChart` com `ReferenceLine` da meta atual; dias acima da meta em `#818CF8` neutro, dias dentro da meta em `#2DD4BF`, dias `incomplete` em cinza tracejado).
     4. **Balanço Energético Diário** (`BarChart` positivo/negativo em relação ao TDEE + card resumo de aderência média de P/C/G).
4. **Check-In Semanal (`CheckInModal.tsx`):**
   - Fluxo em 3 passos claros: (1) Resumo da semana (dias registrados, pesagens, média calórica, variação da tendência); (2) Calibração do TDEE com texto explicativo transparente; (3) Revisão da nova meta de calorias e macros (com diffs `+40 kcal`, `+2g P`, etc., possibilidade de ajustar preferência de macros antes de aceitar, ou manter a meta atual). Salva `CheckInRecord` e atualiza `UserProfile.currentTargets` atomicamente.
5. **Configurações & Dados (`SettingsPage.tsx`):**
   - Edição de perfil, objetivo, taxa semanal, preferência de macros, dia do check-in, unidade (`kg`/`lb`).
   - Lembretes locais (notificação web com detecção de suporte + lembrete visual in-app).
   - Seção **Backup & Portabilidade**: Exportar JSON, Importar JSON (com preview de contagem de registros antes de confirmar e escolha `Substituir tudo` vs `Mesclar`), Exportar CSV.
   - Gerenciador de Alimentos Customizados e Receitas (`ManageCatalogModal`).
   - Zona de Perigo: Resetar dados com confirmação dupla e botão prévio para baixar backup JSON.

#### Checklist de Validação (Definition of Done — Fase 6)
- [ ] Todos os 4 gráficos em Analytics renderizam corretamente em mobile (`375px`) e desktop (`1280px`), respondem ao filtro `7d`/`30d`/`90d`/`Tudo` e exibem estado vazio amigável com poucos dados.
- [ ] Fluxo de Check-In Semanal recalcula metas, salva `CheckInRecord` no histórico e atualiza imediatamente o Dashboard e o Diário.
- [ ] Alterar unidade `kg` <-> `lb` em Configurações atualiza todos os displays e inputs sem alterar os valores canônicos em kg armazenados no Dexie.
- [ ] Exportar JSON -> Resetar Dados -> Importar JSON restaura perfil, histórico alimentar, pesos e check-ins intactos.
- [ ] `npx tsc --noEmit`, `npm run test` e `npm run build` passam 100%.

---

### Fase 7: Polimento de UX, Otimização de Performance, Auditoria PWA Offline e Guia Final de Deploy

#### Objetivo
Realizar auditoria técnica completa de performance, acessibilidade, experiência offline PWA, limpeza de código e entregar documentação final de uso e deploy (`README.md`).

#### Arquivos a Criar / Alterar
- `src/App.tsx` (revisão final de `Suspense` fallbacks e `ErrorBoundary` amigável com opção de exportar backup mesmo em caso de erro inesperado)
- `vite.config.ts` (verificação final de chunking, precache Workbox e tamanho de bundle)
- `README.md` (guia conciso de execução local, testes, deploy na Vercel e deploy no GitHub Pages)
- Eventuais ajustes finos identificados durante a auditoria em componentes existentes

#### Detalhamento Técnico
1. **Auditoria de Code Splitting e Bundle:**
   - Inspecionar saída de `npm run build`: garantir que `index-*.js` fique leve, com `vendor-recharts`, `BarcodeScannerModal` (`@zxing/browser`) e `LabelOcrModal` (`tesseract.js`) estritamente em chunks separados.
2. **Auditoria de Acessibilidade e Teclado:**
   - Verificar `aria-label` em todos os botões apenas com ícone, contraste de cores WCAG AA, `role="dialog"` + `aria-modal="true"` nos modais, foco inicial em inputs de busca e suporte a `Esc`.
3. **Auditoria PWA & Offline:**
   - Validar `manifest.webmanifest` gerado em `dist/`: `name`, `short_name`, `start_url`, `display: standalone`, `icons` (`192`, `512`, `maskable`), `theme_color`.
   - Validar que o `sw.js` faz precache dos assets essenciais e que o fluxo de atualização (`usePwaUpdate`) oferece botão "Atualizar app" quando houver nova versão.
4. **Verificação de Zero Placeholders:**
   - Rodar busca automatizada por `TODO`, `FIXME`, `placeholder`, `console.log` solto e tipos `any` em `src/`.
5. **Documentação `README.md`:**
   - Comandos (`npm run dev`, `npm run test`, `npm run build`, `npm run preview`).
   - Passo a passo direto para deploy na **Vercel** (zero-config) e **GitHub Pages** (via workflow `.github/workflows/deploy-pages.yml`).

#### Checklist de Validação (Definition of Done — Fase 7)
- [ ] Zero ocorrências de `TODO`, `FIXME`, `@ts-ignore`, `@ts-expect-error` ou `: any` em `src/`.
- [ ] `npx tsc --noEmit` passa com 0 erros.
- [ ] `npm run test` passa 100% em todas as suítes (utils, db, engine, openFoodFacts, anvisaParser).
- [ ] `npm run build` e `VITE_BASE_PATH=/macropulse/ npm run build` completam sem erros e com chunks devidamente separados.
- [ ] `README.md` criado e revisado.

---

## 7. Protocolo de Execução para o Claude Code

> **INSTRUÇÕES OBRIGATÓRIAS DE EXECUÇÃO AUTÔNOMA**
> Ao receber este arquivo `plan.md` para implementação, siga rigorosamente este protocolo sem desvios:

1. **Leitura Integral Antes de Agir:**
   - Leia este `plan.md` completamente antes de iniciar qualquer fase para respeitar todos os contratos TypeScript (Seção 3), fórmulas matemáticas (Seção 4), regex ANVISA (Seção 5) e diretrizes visuais (Seção 2).
2. **Execução Estrita Fase por Fase:**
   - Execute **exatamente uma fase por vez**, na ordem sequencial (`Fase 0` → `Fase 1` → `Fase 2` → `Fase 3` → `Fase 4` → `Fase 5` → `Fase 6` → `Fase 7`).
   - Antes de começar uma fase, verifique qual é a primeira fase com checkboxes `- [ ]` pendentes neste `plan.md`.
   - Não antecipe arquivos de fases futuras, exceto stubs estritamente necessários para compilação (e nunca deixe stubs incompletos ao avançar).
3. **Zero Placeholders, Zero `TODO`s, Zero Código Simulado:**
   - É terminantemente proibido deixar comentários `// TODO`, funções vazias, dados mockados hardcoded em produção, `any` implícito/explícito ou `@ts-ignore`.
   - Toda funcionalidade especificada na fase atual deve estar 100% funcional, tipada em modo `strict` e integrada ao Dexie/estado real antes de concluir a fase.
4. **Validação Obrigatória ao Final de Cada Fase:**
   - Antes de declarar uma fase concluída, execute obrigatoriamente no terminal:
     ```bash
     npx tsc --noEmit
     npm run test
     npm run build
     ```
   - Caso qualquer comando falhe, corrija a causa raiz imediatamente e reexecute os três comandos até obter 100% de sucesso.
5. **Atualização Obrigatória do `plan.md`:**
   - Somente após todos os comandos de validação passarem, edite este próprio arquivo `plan.md` marcando os checkboxes do *Checklist de Validação (Definition of Done)* da fase concluída de `- [ ]` para `- [x]`.
   - Ao final de cada fase, apresente um resumo conciso contendo: (a) arquivos criados/modificados, (b) resultado de `tsc`, `vitest` e `build`, e (c) confirmação de que a fase está pronta para avançar à próxima.
6. **Preservação de Arquitetura e Invariantes:**
   - Nunca introduza dependências de backend pago, APIs pagas ou SDKs que exijam chave de API obrigatória.
   - Nunca viole a pureza de `src/engine/` (nenhum import de React, DOM ou IndexedDB).
   - Mantenha todas as strings de interface voltadas ao usuário em **Português do Brasil (PT-BR)** natural e coerente com a filosofia neutra em aderência.
