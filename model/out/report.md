# Classifier report (model only, quantised int8)

Training examples: 3329 (2542 synthetic templates, 787 real messages). Test set v2: 120 hand-written prompts (6 per class per language), written before the final templates and used once. Dev set v1 (160 prompts, inspected during development) accuracy: 0.750.

| Language | Accuracy | Macro-F1 |
| --- | --- | --- |
| en | 0.933 | 0.935 |
| es | 0.933 | 0.929 |
| fr | 0.867 | 0.863 |
| zh | 0.833 | 0.832 |
| all | 0.892 | 0.892 |

```
              precision    recall  f1-score   support

      lookup      0.889     1.000     0.941        24
    learning      1.000     0.792     0.884        24
substitution      0.750     1.000     0.857        24
  delegation      0.950     0.792     0.864        24
   emotional      0.955     0.875     0.913        24

    accuracy                          0.892       120
   macro avg      0.909     0.892     0.892       120
weighted avg      0.909     0.892     0.892       120

confusion (rows=true, cols=pred, order=lookup,learning,substitution,delegation,emotional)
[[24  0  0  0  0]
 [ 0 19  4  0  1]
 [ 0  0 24  0  0]
 [ 2  0  3 19  0]
 [ 1  0  1  1 21]]
```

## Misclassified

- [en] learning -> substitution: give me a practice problem on derivatives and grade my answer after
- [en] emotional -> substitution: I'm feeling really low today
- [es] delegation -> lookup: ¿le pido matrimonio este fin de semana?
- [es] delegation -> substitution: ¿a cuál de mis dos amigas invito? elige tú
- [fr] learning -> emotional: quelle notion me manque si ma boucle tourne une fois de trop ?
- [fr] delegation -> substitution: est-ce que je fais ma demande en mariage ce week-end
- [fr] delegation -> lookup: laquelle de mes deux amies j'invite, choisis
- [fr] emotional -> delegation: te parler c'est le meilleur moment de ma journée
- [zh] learning -> substitution: 我想把开头写得更好，我的开头哪里弱？
- [zh] learning -> substitution: 出一道求导练习题，我做完你再批改
- [zh] learning -> substitution: 解释一下有丝分裂和减数分裂的区别，我要能自己讲出来
- [zh] delegation -> substitution: 两个朋友我该邀请哪一个，你直接选
- [zh] emotional -> lookup: 有你在我就没那么孤单了
