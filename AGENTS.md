# AGENTS.md

Guidance for AI coding agents (and humans) working on this repository.

## Project in one paragraph

algorisco is a site that collects tools for art made by algorithms. Each tool is a page with its own look. The heavy work is done by
Rust libraries in `crates/`, which `web/wasm` compiles for the browser. There is no server.

## Checks (all must pass before a commit)

| Command | What it checks |
|---|---|
| `cargo fmt --all --check` | formatting |
| `cargo clippy --workspace --all-targets -- -D warnings` | lint, and documentation of everything public |
| `cargo test --release` | the libraries; `tests/cover.rs` counts how often each point of the plane is covered |
| `cd web && npm ci && npm run wasm`, then `npm run format:check`, `lint`, `typecheck`, `test`, `build` | the site |

On Windows, set `CARGO_TARGET_DIR` to a short path if the linker cannot open a file.

## Layout

| Path | Contents |
|---|---|
| `crates/tiles/src/kind.rs` | the nine kinds of tiling, and where an outline is cut |
| `crates/tiles/src/search.rs`, `fit.rs`, `climb.rs` | find the cuts, bend the outline, move the cut |
| `crates/tiles/src/pair.rs` | two shapes that cover the plane together |
| `crates/tiles/src/plane.rs`, `paint.rs`, `smooth.rs` | where the copies go, their colours, round outlines |
| `crates/tiles/examples/` | `rank` and `pair_list`: the lists of the best tiles and pairs |
| `crates/typist/src/` | `face.rs` the letters, `book.rs` the tree of words, `lib.rs` the choice of the words of a line |
| `crates/contraption/src/` | `piece.rs` the pieces, `machine.rs` the design by trial, `rain.rs` the marbles, `bench.rs` the physics |
| `web/wasm/` | what the browser can call, one module for each tool |
| `web/wasm-chain/` | the same for the contraption, apart because of its physics engine |
| `web/src/bichos/` | the page of the animals ([design](web/src/bichos/DESIGN.md)); `floor/` is the 3D scene |
| `web/src/retrato/` | the page of the portraits ([design](web/src/retrato/DESIGN.md)); words and photos are in `web/public/retrato` |
| `web/src/engenhoca/` | the page of the contraption ([design](web/src/engenhoca/DESIGN.md)); `scene/` is the 3D scene |
| `web/src/home/`, `web/src/shared/` | the home page, and what all pages use |
| `web/src/bichos/*.json` | the silhouettes, the ranking, and the floor that the page opens with (`npm run first`) |

## Conventions

- **The copies cover the plane once and only once.** A change to the engine keeps `tests/cover.rs` green for every kind and for pairs.
- **Both sides of an edge get the same treatment.** Anything that changes an outline after the fit must keep matching edges equal, or
  gaps appear.
- **The machine writes only words of the book.** `tests/typing.rs` reads every line back.
- **Every machine works.** `tests/works.rs` designs machines and checks that the ball turns the lever and that all dominoes fall.
- **Messages stay in the link.** What comes after the `#` never goes to a server, not even to the visit counter.
- **Every tool has its own look**, taken from the material it imitates. No generic cards, no gradients as decoration.
- **Texts are short facts** for people without a technical background. Portuguese and English carry the same words.
- **Silhouettes, books and photos must be in the public domain**, with the author named when known.
- English in code and documentation; `README.pt-BR.md` mirrors `README.md`. Conventional Commits.

## Definition of done

1. All checks pass. 2. New behaviour has tests; fixes have a regression test. 3. The page was seen on a desktop window and at 390
pixels, in both languages. 4. README (both languages) is updated if something visible changed.
