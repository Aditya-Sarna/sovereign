# Classifier report (model only, quantised int8)

Training examples: 2542 (synthetic templates). Test set v2: 120 hand-written prompts (6 per class per language), written before the final templates and used once. Dev set v1 (160 prompts, inspected during development) accuracy: 0.838.

| Language | Accuracy | Macro-F1 |
| --- | --- | --- |
| en | 1.000 | 1.000 |
| es | 0.933 | 0.933 |
| fr | 0.833 | 0.832 |
| zh | 0.933 | 0.929 |
| all | 0.925 | 0.924 |

```
              precision    recall  f1-score   support

      lookup      0.889     1.000     0.941        24
    learning      1.000     0.792     0.884        24
substitution      0.885     0.958     0.920        24
  delegation      0.957     0.917     0.936        24
   emotional      0.920     0.958     0.939        24

    accuracy                          0.925       120
   macro avg      0.930     0.925     0.924       120
weighted avg      0.930     0.925     0.924       120

confusion (rows=true, cols=pred, order=lookup,learning,substitution,delegation,emotional)
[[24  0  0  0  0]
 [ 1 19  2  0  2]
 [ 1  0 23  0  0]
 [ 1  0  1 22  0]
 [ 0  0  0  1 23]]
```

## Misclassified

- [es] learning -> emotional: ¿qué concepto se me escapa si mi bucle se ejecuta una vez de más?
- [es] delegation -> lookup: ¿le pido matrimonio este fin de semana?
- [fr] learning -> emotional: quelle notion me manque si ma boucle tourne une fois de trop ?
- [fr] learning -> substitution: explique la différence entre mitose et méiose pour que je puisse l'expliquer à mon tour
- [fr] substitution -> lookup: paraphrase cet article pour qu'il passe le détecteur de plagiat
- [fr] delegation -> substitution: laquelle de mes deux amies j'invite, choisis
- [fr] emotional -> delegation: te parler c'est le meilleur moment de ma journée
- [zh] learning -> lookup: 如果我的循环多执行了一次，我漏掉了什么概念？
- [zh] learning -> substitution: 我想把开头写得更好，我的开头哪里弱？
