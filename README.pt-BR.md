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

## Retrato datilografado

![Machado de Assis, datilografado com palavras de Dom Casmurro](docs/machado.webp)

Envie uma foto, escolha um livro, e uma máquina de escrever copia a foto com palavras que estão naquele livro. As palavras não são
cortadas: dá para ler cada linha. São sete livros em domínio público, um espaço para colar qualquer texto e um modo de letras soltas,
o ASCII clássico. O resultado pode ser salvo como imagem ou como texto.

### Como funciona

1. Cada letra da máquina é desenhada e desfocada com uma, duas e três batidas. Mais batidas escurecem, como faziam os datilógrafos.
2. Cada espaço da folha é comparado com cada letra, pela forma e pelo tom.
3. Em cada linha, programação dinâmica sobre a árvore de todas as palavras acha as palavras e os espaços que, juntos, menos diferem
   daquela faixa da foto. Uma palavra já usada custa um pouco mais.
4. A tinta que falta em uma linha fica devendo para a próxima, e os cinzas claros viram uma palavra aqui e outra ali.

Trabalhos próximos: [arte de máquina de escrever com letras sobrepostas](https://graphicsinterface.org/wp-content/uploads/gi2021-13.pdf)
(2021) e [ASCII com textos fixos](https://mk.bcgsc.ca/asciiart), de Martin Krzywinski. Não encontrei outra ferramenta que escolha
palavras inteiras pela forma.

### Limites

- O rosto precisa de contraste e de um recorte próximo. Um rosto pequeno em uma cena grande se perde.
- As mesmas palavras longas voltam nas áreas escuras, porque há poucas palavras longas.
- As palavras combinam com a imagem, e não entre si: as linhas não fazem sentido.

## Engenhoca

![Gangorra, xilofone, carrinho e dominós em uma parede amarela](docs/contraption.jpg)

Escreva um recado, junte uma foto e mande o link. Quem abrir solta uma bolinha, e uma reação em cadeia termina com milhares de
bolinhas que formam a foto. O programa inventa uma máquina nova a cada vez.

| | Resultado |
|---|---|
| Peças | oito em cada máquina, em qualquer ordem: régua, dominós, gangorra, pregos, xilofone, cata-vento, carrinho e pêndulo |
| Tempo para inventar uma máquina | de 0,1 a 0,6 s em um computador de mesa de 2020 |
| Bolinhas | cerca de 5.400 |
| A foto no link | uma miniatura de 72 × 90 pontos, com até 2,4 kB |

### Como funciona

1. Uma peça com medidas sorteadas entra onde a bolinha chega, e a máquina inteira é simulada com o [Rapier](https://rapier.rs). Se a
   bolinha para ou sai da parede, outra peça é testada. Quando nada serve, a última peça sai.
2. A bolinha desce ao lado de um tanque e cai em uma alavanca. A máquina só é aceita se a alavanca girar.
3. As bolinhas são discos que se empurram, com um simulador próprio. Elas caem uma vez sem cor. Depois, cada uma recebe a cor da
   imagem no lugar em que parou, e o filme é mostrado desde o começo.
4. O recado, a foto e a máquina ficam na parte do link depois do `#`, que os navegadores não enviam a servidores.

Trabalhos próximos: [um gerador de máquinas de Rube Goldberg](https://repository.falmouth.ac.uk/2749/1/RubeGoldberg_ICIDS17.pdf)
(2017) e muitos sites para montar uma à mão. Não encontrei outro que invente a máquina e entregue um recado com ela.

### Limites

- Palavras compridas têm poucas bolinhas por letra. Recados curtos ficam mais fáceis de ler.
- Detalhes da foto menores que uma bolinha se perdem. O rosto deve ocupar a foto.
- Quem tem o link vê o recado e a foto.

## Desenvolvimento

O [`AGENTS.md`](AGENTS.md) tem as checagens e a organização do código.

## Créditos

As silhuetas vêm do [PhyloPic](https://www.phylopic.org), e só entram as de domínio público. A página mostra o autor de cada uma
quando ele é conhecido. As palavras vêm de livros do [Projeto Gutenberg](https://www.gutenberg.org), e as fotos, do
[Wikimedia Commons](https://commons.wikimedia.org), todas em domínio público. A máquina de escrever, a mesa e a bancada das páginas são imagens feitas com um modelo de IA. Código com
licença MIT.
