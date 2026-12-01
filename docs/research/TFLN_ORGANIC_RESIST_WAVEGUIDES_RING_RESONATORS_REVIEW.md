# Revisão técnica independente — TFLN, resist orgânico, guias e microrressonadores

> Bibliografia de domínio mantida pelo OIX: [TFLN / LNOI reference catalog](https://github.com/scoobiii/oix/blob/main/docs/research/TFLN-REFERENCE-CATALOG.md). Esta revisão é a interpretação de engenharia do ParametrIX, não uma cópia dos papers.

**Documento:** research note para PR #16  
**Status:** revisão bibliográfica preliminar; não é reprodução do artigo nem especificação de processo  
**Data da revisão:** 2026-12-01  
**Escopo:** thin-film lithium niobate (TFLN/LNOI), litografia com resist orgânico, guias integrados e ressonadores em anel

## 1. Referência central e limite documental

Felipe Boechat Mazzi e Felippe Alexandre Silva Barbosa, “Organic resist based fabrication of integrated waveguides and ring resonators in thin-film lithium niobate”, OMN/SBFoton International Optics and Photonics Conference, 2023. DOI informado no registro IEEE: [10.1109/OMN/SBFotonIOPC58971](https://doi.org/10.1109/OMN/SBFotonIOPC58971).

O programa oficial do congresso associa o trabalho à fabricação de fotônica quântica integrada em TFLN e apresenta como motivação reduzir a dependência de processos que usam HSQ ou máscaras duras de SiO₂, que adicionam complexidade à fabricação. O registro bibliográfico da FAPESP confirma autores, título, congresso e ano.

**Limite:** o texto integral do artigo IEEE não foi obtido nesta revisão. Portanto, o texto abaixo é uma síntese técnica original do escopo publicamente verificável, não uma reescrita seção a seção. Não atribui ao artigo receita de processo, dimensões, rugosidade, perda óptica, fator Q ou rendimento que não estejam confirmados na fonte acessível.

## 2. Síntese técnica original do problema

O niobato de lítio em filme fino combina propriedades eletro-ópticas e não lineares úteis para circuitos fotônicos compactos. A fabricação de guias e ressonadores exige transferir padrões submicrométricos para uma camada de TFLN mantendo controle de largura, profundidade de corrosão, perfil lateral, rugosidade e espaçamento de acoplamento.

Uma rota baseada em resist orgânico procura simplificar a etapa de definição do padrão e reduzir etapas auxiliares associadas a máscaras de alta robustez. A viabilidade não depende apenas de o resist aceitar a litografia: a máscara precisa manter seletividade suficiente durante a transferência do padrão para o TFLN e permitir remoção e limpeza sem deixar resíduos que aumentem absorção ou espalhamento.

O desafio é particularmente sensível em ressonadores em anel. O desempenho depende simultaneamente da perda de propagação, do raio de curvatura, da seção transversal do guia e do acoplamento entre o anel e o guia de barramento. Uma variação pequena na largura ou no gap altera o acoplamento e pode mudar o regime observado. Assim, a avaliação do processo deve combinar metrologia geométrica com caracterização espectral, em vez de usar apenas a aparência do padrão litográfico como critério de qualidade.

## 3. Interpretação de engenharia — sem atribuição indevida ao paper

A hipótese tecnológica a investigar é se uma máscara orgânica pode entregar uma janela de processo reprodutível para TFLN, com menos complexidade total e qualidade óptica comparável às rotas estabelecidas. A comparação precisa incluir o fluxo completo, não apenas o custo ou a facilidade de aplicação do resist.

Variáveis que um estudo experimental deveria registrar:

- substrato LNOI: corte cristalográfico, espessura de LN, espessura do óxido enterrado e espessura do substrato;
- resist: química/tipo, polaridade, espessura após spin coating, bake, dose, desenvolvimento e uniformidade;
- transferência de padrão: máscara, química de plasma, potência, pressão, tempo, profundidade e seletividade;
- geometria final: largura superior/inferior, profundidade, ângulo de parede lateral, rugosidade e gap de acoplamento;
- pós-processo: remoção de resist, limpeza, recozimento e revestimento, quando aplicáveis;
- caracterização: perda de propagação, espectro de transmissão, FSR, Q carregado, Q intrínseco, regime de acoplamento e incerteza de medição.

Esses itens são uma matriz de avaliação proposta para trabalhos futuros; não são parâmetros atribuídos ao artigo de Mazzi e Barbosa.

## 4. Dez trabalhos relacionados e o que acrescentam

1. **Mazzi & Barbosa (2023), Organic resist based fabrication...** — referência central; o programa oficial descreve a motivação de explorar resist orgânico em TFLN frente à complexidade associada a HSQ e hard masks. [DOI](https://doi.org/10.1109/OMN/SBFotonIOPC58971).
2. **Younesi et al. (2025), Fabrication of low-loss lithium niobate on insulator waveguides on the wafer scale** — rota de escala de wafer com resist quimicamente amplificado e corrosão seca otimizada; reporta guias monomodo com perdas próximas de 0,02 dB/cm. [DOI](https://doi.org/10.1364/OME.540146).
3. **Zhang et al. (2021), An Ultra-High-Q Lithium Niobate Microresonator Integrated with a Silicon Nitride Waveguide in the Vertical Configuration for Evanescent Light Coupling** — demonstra integração híbrida vertical LN/SiN e Q até 1,4 × 10⁷; relevante para alternativas de acoplamento. [DOI](https://doi.org/10.3390/mi12030235).
4. **Chen et al. (2022), Integrated Lithium Niobate Microring Resonators Fabricated With 515 nm Femtosecond Laser Ablation** — investiga ablação femtossegundo combinada com etch assistido por feixe de íons para microrressonadores integrados. [DOI](https://doi.org/10.1109/LPT.2022.3176972).
5. **Li et al. (2022), Photonic integration of lithium niobate micro-ring resonators onto silicon nitride waveguide chips by transfer-printing** — apresenta integração heterogênea de membranas LN pré-fabricadas em chips SiN por transferência. [DOI](https://doi.org/10.1364/OME.474200).
6. **Wei et al. (2023), Ultrahigh-Q lithium niobate microring resonator with multimode waveguide** — reporta Q intrínseco de 6 × 10⁶ e FSR de 56 GHz; destaca a influência do desenho multimodo e de curvas Euler. [DOI](https://doi.org/10.1364/OL.489387).
7. **Shi et al. (2024), Reduced material loss caused by Electron Beam Lithography in thin-film lithium niobate through post-process annealing** — compara EBL e DUV e investiga dano induzido por feixe e recuperação por recozimento; reporta aumento do Q intrínseco após pós-processo. [DOI](https://doi.org/10.1016/j.optmat.2024.115049).
8. **Zhuang et al. (2023), High-Q Thin-Film Lithium Niobate Microrings Fabricated with Wet Etching** — rota de corrosão úmida para microracetrack com Q intrínseco acima de 9,27 × 10⁶; relevante para throughput e reprodutibilidade. [DOI](https://doi.org/10.1002/adma.202208113).
9. **Kim et al. (2024), Fabrication of low-loss symmetrical rib waveguides based on x-cut lithium niobate on insulator for integrated quantum photonics** — otimiza corrosão rasa e simetria de guias rib; reporta perda de propagação de 0,16 dB/cm. [DOI](https://doi.org/10.4218/etrij.2024-0137).
10. **Wang et al. (2025), Large free spectral range, high Q-factor microring resonator in thin-film lithium niobate photonics** — aborda o compromisso entre FSR, confinamento e Q em microrressonadores TFLN. [DOI](https://doi.org/10.1364/OL.559207).

## 5. Conclusões comparativas

A literatura indica que não existe uma única rota universalmente superior. Resist, máscara, método de corrosão, pós-processo e geometria precisam ser avaliados em conjunto. Rotas EBL/HSQ, resist quimicamente amplificado, corrosão úmida, ablação a laser e integração por transferência resolvem problemas diferentes e têm custos e limites distintos.

Para o tema do paper central, a pergunta de engenharia correta é: **o fluxo com resist orgânico mantém fidelidade geométrica e desempenho óptico suficientes, com menor complexidade total, quando comparado a fluxos de referência sob o mesmo stack e critérios de medição?** A resposta requer dados experimentais pareados e incertezas reportadas.

## 6. Relação com o PR #16 do ParametrIX

O kernel atual em `src/kernel/opticalPhotonics.ts` modela um MZI ideal e gera indicadores analíticos de potência bar/cross. Ele não implementa guia TFLN fabricável, microring, processo de litografia, corrosão, solver eletromagnético ou caracterização experimental. A etiqueta `tfln` é uma seleção de plataforma no modelo de triagem, não evidência de compatibilidade com um PDK ou processo real.

Este PR deve continuar descrito como **triagem analítica MZI / CAD-CAE-CAM conceitual**. O trabalho de resist orgânico e microrressonadores deve ser tratado como referência científica e requisito para uma fase futura, não como funcionalidade entregue.

### Extensão futura proposta (fora do escopo funcional deste PR)

- modelo paramétrico de guia rib/ridge TFLN e microring/racetrack;
- entradas explícitas para raio, largura, gap, espessura, corte cristalográfico e stack;
- resultados de solver e medições armazenados separadamente dos resultados analíticos;
- extração de FSR, Q carregado/intrínseco, perda e regime de acoplamento a partir de dados medidos;
- processo de fabricação como plano versionado, sempre `requires_pdk` até existir PDK, layer map, DRC e regras de foundry;
- VUC deve validar esquema, consistência, unidades, proveniência e integridade dos dados, sem declarar desempenho físico a partir de dados sintéticos.

## 7. Fontes consultadas

- Programa oficial OMN/SBFoton 2023: https://conference2023.sbfoton.org.br/program.html
- Registro bibliográfico FAPESP: https://bv.fapesp.br/pt/bolsas/199157/microfabricacao-e-otimizacao-de-cavidades-oticas-integradas-de-niobato-de-litio/
- Os DOI links acima identificam as publicações primárias. Os números de desempenho foram incluídos somente quando confirmados nos registros/resumos consultados.

**Conclusão de revisão:** referência científica relevante para uma linha futura de fabricação TFLN; não altera a natureza analítica do MZI já implementado e não habilita liberação de fabricação.
