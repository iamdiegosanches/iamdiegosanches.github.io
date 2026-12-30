| Camada | FVU CLT | FVU CLT, todos os tokens | L0 CLT | Mortas % CLT | FVU PLT | FVU PLT, todos os tokens | L0 PLT | Mortas % PLT |
|---|---|---|---|---|---|---|---|---|
| 0 | 0.054 | 0.016 | 31.9 | 2.9 | 0.037 | 0.011 | 32.0 | 1.9 |
| 1 | 0.082 | 0.045 | 32.0 | 4.8 | 0.084 | 0.046 | 32.0 | 3.7 |
| 2 | 0.120 | 0.074 | 32.0 | 4.6 | 0.140 | 0.086 | 32.0 | 3.9 |
| 3 | 0.133 | 0.056 | 32.0 | 8.9 | 0.160 | 0.067 | 32.0 | 8.1 |
| 4 | 0.145 | 0.026 | 32.0 | 11.4 | 0.187 | 0.034 | 32.0 | 11.6 |
| 5 | 0.157 | 0.022 | 32.0 | 10.1 | 0.205 | 0.029 | 32.0 | 11.0 |
| 6 | 0.178 | 0.075 | 32.0 | 10.1 | 0.232 | 0.097 | 32.0 | 9.8 |
| 7 | 0.188 | 0.181 | 32.0 | 14.6 | 0.246 | 0.237 | 32.0 | 19.3 |
| 8 | 0.184 | 0.026 | 32.0 | 20.9 | 0.235 | 0.034 | 32.0 | 20.4 |
| 9 | 0.146 | 0.001 | 32.0 | 34.9 | 0.185 | 0.001 | 32.0 | 22.8 |
| 10 | 0.147 | 0.002 | 32.0 | 32.6 | 0.199 | 0.003 | 32.0 | 8.5 |
| 11 | 0.138 | 0.131 | 32.0 | 41.1 | 0.199 | 0.188 | 32.0 | 9.5 |

A coluna FVU deixa de fora `[CLS]` e `[SEP]`; a coluna seguinte conta todos os tokens. Nesses dois tokens a saída das MLPs tem norma muito maior e domina a variância total.

| Troca de todas as MLPs, sem nós de erro | KL | Concordância top-1 | Parâmetros | Tokens de treino |
|---|---|---|---|---|
| CLT (d_features 6144, k 32) | 0.247 | 76.7% | 425 M | 100.0 M |
| PLT (d_features 6144, k 32) | 0.379 | 71.5% | 113 M | 100.0 M |
| Baseline: cada MLP trocada pela sua média | 5.708 | 6.9% | 0 | 0 |

O CLT tem 3.7 vezes mais parâmetros que o PLT (425 M contra 113 M): a comparação fixa `d_features`, `k` e tokens de treino, não o tamanho.

Medido em 16697 posições de `[MASK]` de 300 documentos de validação.
