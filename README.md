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

## The library

`crates/tiles` is a Rust library without dependencies:

```rust
use silhouette_tiles::{Goal, KINDS, NORMAL, plane, tiles};

let goal = Goal::new(&outline).expect("a shape with an area");
let best = KINDS.iter().flat_map(|kind| tiles(&goal, kind, NORMAL)).max_by(|a, b| a.likeness.total_cmp(&b.likeness));
let copies = plane::patch(&best.unwrap(), 6.0); // how to move the tile to cover the plane
```

## Development

[`AGENTS.md`](AGENTS.md) has the checks and the layout. Each tool of the site has its own
[design notes](web/src/bichos/DESIGN.md).

## Credits

The silhouettes come from [PhyloPic](https://www.phylopic.org), and only those in the public domain are used. The page names the
author of each one when it is known. MIT license for the code.
