# algorisco

[![ci](https://github.com/LeonardoPizzoquero/algorisco/actions/workflows/ci.yml/badge.svg)](https://github.com/LeonardoPizzoquero/algorisco/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A studio of art made by algorithms, in the browser. The name joins _algoritmo_ and _risco_, the line drawn before the cut.
[Português](README.pt-BR.md)

**[algorisco.leonardopizzoquero.dev](https://algorisco.leonardopizzoquero.dev)**: free, nothing is uploaded.

![Hens and puppies cut from wood that cover a floor without a gap](docs/hen-puppy.jpg)

## Animals that interlock

Pick a silhouette, draw one or upload a picture. Its outline changes as little as possible until copies of it cover the plane
without gaps or overlaps, as in the prints of M. C. Escher. Two different animals can also share a floor, each one surrounded by
the other. The result can be saved as a picture, as an SVG for laser cutting and as an STL for 3D printing.

| | Result |
|---|---|
| Kinds of tiling | the nine general ones of Heesch and Kienzle |
| 54 animals of the page | all of them became tiles, with a likeness from 65% (rhea) to 96% (seal) |
| Best pair among them | cat and pigeon, 91% each |
| All 7,790 silhouettes of PhyloPic in the public domain | 7,455 became tiles, half of them with 85% or more, in a faster search |
| Time | one or two seconds for an animal, on a desktop computer from 2020 |

_Likeness_ is the area that the tile and the silhouette share, over the area that they cover together.

### How it works

1. The outline becomes 90 points, and the search tries every way of cutting it into edges that match, such as "this edge is that
   one moved" or "this edge is its own half turn". Running sums give the cost of each cut in constant time.
2. The best cuts are bent: the nearest outline that obeys the cut comes from a least squares problem, its points slide along the
   silhouette, and the two steps repeat.
3. The cut then moves one step at a time while the likeness grows.

Step 1 follows the exhaustive search of [Nagata and Imahori](https://link.springer.com/article/10.1007/s00453-020-00695-6), and the
problem was stated by [Kaplan and Salesin](https://history.siggraph.org/?p=118304). For two shapes, both outlines are cut into four
edges, and each edge of one is an edge of the other walked backwards.

### Limits

- The outline is compared as an area. A thin leg or a beak counts little, so it can shrink or get thicker.
- Uploaded pictures need a single subject on a plain or clear background.
- The files for cutting and printing were checked as geometry, not on a machine.

## Typewritten portrait

![Machado de Assis, typed with words of his novel Dom Casmurro](docs/machado.webp)

Upload a photo, choose a book, and a typewriter copies the photo with words that are in that book. Words are not cut: every line can
be read. There are seven books in the public domain, a place to paste any text, and a mode of loose letters, the classic ASCII art.
The result can be saved as a picture or as text.

### How it works

1. Each letter of the machine is drawn and blurred with one, two and three strikes. More strikes make it darker, as typists did.
2. Every cell of the sheet is compared with every letter, by shape and by tone.
3. For each line, dynamic programming over the tree of all words finds the words and spaces that together differ least from that
   strip of the photo. A word that was already used costs a little more.
4. The ink that a line lacks is owed to the next one, so light greys become a word here and there.

Related work: [typewriter art with overlapping letters](https://graphicsinterface.org/wp-content/uploads/gi2021-13.pdf) (2021) and
[ASCII art from fixed texts](https://mk.bcgsc.ca/asciiart) by Martin Krzywinski. I did not find another tool that picks whole words
by their shape.

### Limits

- Faces need contrast and a close crop. A small face in a large scene gets lost.
- The same long words come back in dark areas, because few words are that long.
- The words fit the picture, not each other: the lines make no sense.

## Contraption

![Seesaw, xylophone, toy car and dominoes on a yellow wall](docs/contraption.jpg)

Write a message, add a photo and send the link. Whoever opens it lets a ball go, and a chain reaction ends with thousands of marbles
that form the photo. The program designs a new machine each time.

| | Result |
|---|---|
| Pieces | eight in every machine, in any order: ruler, dominoes, seesaw, nails, xylophone, pinwheel, toy car and pendulum |
| Time to design a machine | 0.1 to 0.6 s on a desktop computer from 2020 |
| Marbles | about 5,400 |
| The photo in the link | a miniature of 72 × 90 points, up to 2.4 kB |

### How it works

1. A piece with random measures is put where the ball arrives, and the whole machine is simulated with
   [Rapier](https://rapier.rs). If the ball gets stuck or leaves the wall, another one is tried. When nothing fits, the last piece goes.
2. The ball goes down beside a tank and falls on a lever. The machine is accepted only if the lever turns.
3. The marbles are discs that push each other away, with their own small solver. They fall once without colour. Then each one takes the
   colour of the picture at the place where it stopped, and the film is shown from the start.
4. Message, photo and machine are written in the part of the link after the `#`, which browsers do not send to servers.

Related work: [a generator of Rube Goldberg machines](https://repository.falmouth.ac.uk/2749/1/RubeGoldberg_ICIDS17.pdf) with a planner
(2017), and many sites to build one by hand. I did not find another that designs the machine and delivers a message with it.

### Limits

- Long words have few marbles for each letter. Short messages read better.
- Details of a photo smaller than a marble are lost. A face should fill it.
- Whoever has the link can see the message and the photo.

## The libraries

`crates/tiles` and `crates/typist` are Rust libraries without dependencies, and `crates/contraption` uses Rapier:

```rust
use silhouette_tiles::{Goal, KINDS, NORMAL, plane, tiles};

let goal = Goal::new(&outline).expect("a shape with an area");
let best = KINDS.iter().flat_map(|kind| tiles(&goal, kind, NORMAL)).max_by(|a, b| a.likeness.total_cmp(&b.likeness));
let copies = plane::patch(&best.unwrap(), 6.0); // how to move the tile to cover the plane
```

## Development

[`AGENTS.md`](AGENTS.md) has the checks and the layout. Each tool of the site has its own
design notes: [animals](web/src/bichos/DESIGN.md), [portrait](web/src/retrato/DESIGN.md), [contraption](web/src/engenhoca/DESIGN.md).

## Credits

The silhouettes come from [PhyloPic](https://www.phylopic.org), and only those in the public domain are used. The page names the
author of each one when it is known. The words come from books of [Project Gutenberg](https://www.gutenberg.org), and the photos from
[Wikimedia Commons](https://commons.wikimedia.org): [Machado de Assis](https://commons.wikimedia.org/wiki/File:Machado_de_Assis_by_Marc_Ferrez.jpg)
by Marc Ferrez, [Chiquinha Gonzaga](https://commons.wikimedia.org/wiki/File:Chiquinha_Gonzaga_portrait_1877.jpg),
[Santos Dumont](https://commons.wikimedia.org/wiki/File:Alberto_Santos-Dumont-portrait_(restored).jpg) and the Mona Lisa, all in the
public domain. The typewriter, the desk and the bench of the pages are pictures made with an image model. MIT license for the code.
