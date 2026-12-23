# Fundações de Design System do ParametrIX

O shell e os painéis do ParametrIX consolidam seis especificações oficiais de interface, layout responsivo e espaçamento em uma única arquitetura de tokens CSS (`src/index.css`) e contratos TypeScript (`src/kernel/designSystemFoundations.ts`).

## 1. As 6 Referências Adotadas

| # | Sistema | Origem | Aplicação no ParametrIX | Prefixo / Classe |
|---|---------|--------|-------------------------|------------------|
| 1 | **Apple Human Interface Guidelines** | `developer.apple.com/design/human-interface-guidelines` | Alvos táteis mínimos (`44px` mobile / `40px` desktop), áreas seguras (`env(safe-area-inset-*)`), foco visível (`focus-visible`), hierarquia óptica e `prefers-reduced-motion`. | `--hig-*`, `.hig-touch-target`, `.hig-focus-ring` |
| 2 | **Google Material Design 3** | `m3.material.io/foundations/layout` | Classes adaptáveis de janela (`compact`, `medium`, `expanded`, `large`, `extra-large`) com margens, calhas e layouts canônicos (`single-pane-feed`, `list-detail`, `supporting-pane`). | `--m3-margin`, `--m3-gutter`, `--m3-pane-gap` |
| 3 | **Microsoft Fluent 2** | `fluent2.microsoft.design/layout` | Grade espacial estrita em múltiplos de `4px` (`0px` a `64px`) para ritmo consistente de controles, barras e cabeçalhos. | `--fluent-unit`, `--fluent-space-*` |
| 4 | **IBM Carbon Design System** | `carbondesignsystem.com/building-blocks/spacing` | Escala de espaçamento entre componentes de `2px` (`spacing-01`) a `64px` (`spacing-10`). | `--carbon-spacing-01` .. `--carbon-spacing-10` |
| 5 | **Atlassian Design System** | `atlassian.design/foundations/spacing` | Tokens semânticos globais `space.0` a `space.800` para gerenciar `inset`, `stack`, `inline` e seções em todo o projeto. | `--ds-space-0` .. `--ds-space-800` |
| 6 | **Ant Design** | `ant.design/docs/spec/layout` | Grade responsiva de **24 colunas** com `span` `1–24`, breakpoints `xs`–`xxl` e calhas adaptáveis. | `.ant-grid-24`, `.ant-col-*`, `.ant-col-{bp}-*` |

## 2. Classes Adaptáveis Material Design 3 + Breakpoints Ant 24-Col

| Classe M3 | Largura | Painéis M3 | Margem / Calha M3 | Breakpoint Ant | Calha Ant |
|-----------|---------|------------|-------------------|----------------|-----------|
| `compact` | `< 600px` | 1 (`single-pane-feed`) | `16px / 16px` | `xs` (`0–575px`) / `sm` (`576–767px`) | `12px` |
| `medium` | `600–839px` | 2 (`list-detail`) | `24px / 16px` | `md` (`768–991px`) | `16px` |
| `expanded` | `840–1199px` | 2 (`list-detail`) | `24px / 24px` | `lg` (`992–1199px`) | `16px` |
| `large` | `1200–1599px` | 3 (`supporting-pane`) | `24px / 24px` | `xl` (`1200–1599px`) | `24px` |
| `extra-large` | `>= 1600px` | 3 (`supporting-pane`) | `32px / 24px` | `xxl` (`>= 1600px`) | `24px` |

## 3. Escalas Unificadas de Espaçamento (2px a 64px)

| Valor | IBM Carbon | Microsoft Fluent 2 (4px) | Atlassian Design |
|-------|------------|--------------------------|------------------|
| `0px` | — | `--fluent-space-none` | `--ds-space-0` |
| `2px` | `--carbon-spacing-01` | — (sub-passo óptico) | `--ds-space-025` |
| `4px` | `--carbon-spacing-02` | `--fluent-space-xxs` | `--ds-space-050` |
| `6px` | — | — | `--ds-space-075` |
| `8px` | `--carbon-spacing-03` | `--fluent-space-xs` | `--ds-space-100` |
| `12px` | `--carbon-spacing-04` | `--fluent-space-s` | `--ds-space-150` |
| `16px` | `--carbon-spacing-05` | `--fluent-space-m` | `--ds-space-200` |
| `20px` | — | `--fluent-space-l` | `--ds-space-250` |
| `24px` | `--carbon-spacing-06` | `--fluent-space-xl` | `--ds-space-300` |
| `32px` | `--carbon-spacing-07` | `--fluent-space-xxl` | `--ds-space-400` |
| `40px` | `--carbon-spacing-08` | — | `--ds-space-500` |
| `48px` | `--carbon-spacing-09` | `--fluent-space-xxxl` | `--ds-space-600` |
| `64px` | `--carbon-spacing-10` | `--fluent-space-hero` | `--ds-space-800` |

## 4. Inspetor Interativo na Interface

O módulo `DesignSystemFoundationsSection` (`src/components/DesignSystemFoundationsSection.tsx`) é renderizado no painel **ADM / Control Plane** e mostra em tempo real:
- A classe de janela Material Design 3 e o breakpoint Ant 24-col ativos conforme a largura real do navegador;
- Prévia interativa da grade Ant Design de 24 colunas (`12/12`, `8/8/8`, `6/12/6`, `16/8`, `4/20`);
- Régua ao vivo das escalas de espaçamento IBM Carbon, Microsoft Fluent 2 e Atlassian Design usando as variáveis CSS reais.

## 5. Verificação

```bash
export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH
npm run lint
npm test -- --run --coverage --coverage.thresholds.lines=100 --coverage.thresholds.functions=100 --coverage.thresholds.branches=100 --coverage.thresholds.statements=100
npm run audit:cad
npm run build
npm run vuc:proof
```
