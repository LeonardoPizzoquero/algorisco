# algorisco

Um ateliê de arte feita por algoritmos, no navegador. O nome junta algoritmo e risco, a linha que se traça antes do corte.
[English](README.md)

**[algorisco.leonardopizzoquero.dev](https://algorisco.leonardopizzoquero.dev)**: grátis, e nada é enviado para servidor nenhum.

![Galinhas e cachorros de madeira que cobrem o piso sem deixar buraco](docs/hen-puppy.jpg)

## Bichos que se encaixam

Escolha uma silhueta, desenhe uma ou envie uma imagem. O contorno muda o mínimo possível até as cópias cobrirem o plano sem buraco
nem sobreposição, como nas gravuras de M. C. Escher. Dois bichos diferentes também podem dividir o piso, um cercando o outro. O
resultado pode ser salvo como imagem, como SVG para corte a laser e como STL para impressora 3D.

| | Resultado |
|---|---|
| Tipos de encaixe | os nove gerais de Heesch e Kienzle |
| 54 bichos da página | todos viraram peça, com semelhança de 65% (ema) a 96% (foca) |
| Melhor par entre eles | gato e pombo, 91% cada um |
| Todas as 7.790 silhuetas de domínio público do PhyloPic | 7.455 viraram peça, metade delas com 85% ou mais, em uma busca mais rápida |
| Tempo | um ou dois segundos por bicho, em um computador de mesa de 2020 |

_Semelhança_ é a área que a peça e a silhueta têm em comum, dividida pela área que as duas cobrem juntas.

### Como funciona

1. O contorno vira 90 pontos, e a busca testa todas as formas de cortá-lo em bordas que combinam, como "esta borda é aquela
   deslocada" ou "esta borda é igual a si mesma de cabeça para baixo". Somas acumuladas dão o custo de cada corte em tempo
   constante.
2. Os melhores cortes são dobrados: o contorno mais próximo que obedece ao corte sai de um problema de mínimos quadrados, os pontos
   deslizam pela silhueta, e os dois passos se repetem.
3. Depois o corte anda um passo por vez enquanto a semelhança cresce.

O passo 1 segue a busca exaustiva de [Nagata e Imahori](https://link.springer.com/article/10.1007/s00453-020-00695-6), e o problema
foi proposto por [Kaplan e Salesin](https://history.siggraph.org/?p=118304). Com dois bichos, os dois contornos são cortados em
quatro bordas, e cada borda de um é uma borda do outro percorrida ao contrário.

### Limites

- O contorno é comparado como área. Uma perna fina ou um bico conta pouco e pode encolher ou engrossar.
- A imagem enviada precisa ter um objeto só, em fundo liso ou transparente.
- Os arquivos para corte e impressão foram conferidos como geometria, não em uma máquina.

## Desenvolvimento

O [`AGENTS.md`](AGENTS.md) tem as checagens e a organização do código.

## Créditos

As silhuetas vêm do [PhyloPic](https://www.phylopic.org), e só entram as de domínio público. A página mostra o autor de cada uma
quando ele é conhecido. Código com licença MIT.
