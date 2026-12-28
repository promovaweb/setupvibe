#### Erros e casos-limite

- Ponto sem dado (nó desligado, guest parado, Proxmox reiniciado): vira
  lacuna. O resumo ignora e informa a cobertura do período.
- Série inteira sem dado: resumo nulo com o motivo, sem erro.
- Valor negativo ou não numérico: tratado como sem dado.
- Guest que mudou de nó: o histórico vem do nó onde ele está agora; o
  Proxmox guarda o histórico por guest, e a leitura segue o nó atual.
- Guest ou armazenamento criado há pouco: poucos pontos; tendência
  `unknown` e previsão `insufficient`.
- Métricas que mudam com a versão do Proxmox (nomes de campos, pressão de
  recursos nas versões novas): o lote 1 confere nos fontes e entrega nomes
  estáveis; campo que a versão não devolve fica ausente, sem erro.
- Armazenamento compartilhado: aparece uma vez na previsão, lido por um nó
  que o alcança.
- Armazenamento desligado ou que não informa uso: fora da previsão, com
  aviso.
- Maiores consumidores numa conexão grande: teto de guests lidos e de
  leituras simultâneas, com aviso quando o teto corta a lista.
- Previsão: regressão linear sobre o uso do período (padrão `month`);
  crescimento nulo ou negativo não tem estimativa; estimativa acima de dez
  anos vira "mais de dez anos"; a saída diz que é estimativa.
- Redução de pontos: cada ponto de saída é a média dos pontos do trecho
  (ou o máximo, com `cf` máximo); um trecho só com lacunas continua lacuna.
- Privilégio: o lote 1 confere nos fontes o privilégio de cada rota
  (`Sys.Audit`, `VM.Audit`, `Datastore.Audit`) e registra.
- Histórico que ainda não tem arquivo no Proxmox: série sem dado, não
  erro (DEC-009).
- Nó offline: a leitura falha com a causa, sem travar; `top` e `forecast`
  seguem com os outros nós e avisam.

