//! The tools of algorisco for the browser.

use silhouette_tiles::pair::{PAIR, pair};
use silhouette_tiles::plane::{Move, neighbours, spread};
use silhouette_tiles::{Goal, KINDS, NORMAL, Point, carry, paint, point, smooth, tiles, trace};
use wasm_bindgen::prelude::*;

/// Points added between two points of an outline.
const FINE: usize = 3;

fn read(numbers: &[f32]) -> Vec<Point> {
    numbers.as_chunks::<2>().0.iter().map(|p| point(p[0].into(), p[1].into())).collect()
}

fn write(points: &[Point]) -> Vec<f32> {
    points.iter().flat_map(|p| [p.x as f32, p.y as f32]).collect()
}

/// The number of ways of tiling that [`Shape::tile`] knows.
#[wasm_bindgen(js_name = kindCount)]
pub fn kind_count() -> usize {
    KINDS.len()
}

/// The outline of the largest patch of cells that are not zero, as x and y of each point.
#[wasm_bindgen(js_name = traceOutline)]
pub fn trace_outline(cells: &[u8], wide: usize) -> Option<Vec<f32>> {
    let cells: Vec<bool> = cells.iter().map(|&cell| cell != 0).collect();
    trace(&cells, wide).map(|outline| write(&outline))
}

/// A silhouette, ready to become a tile.
#[wasm_bindgen]
pub struct Shape {
    goal: Goal,
    /// The middle and the size of each eye.
    eyes: Vec<(Point, f64)>,
    reach: f64,
}

/// A floor: one or two pieces, and where their copies go.
#[wasm_bindgen]
pub struct Floor {
    pieces: Vec<Piece>,
    moves: Vec<Move>,
    colours: Vec<usize>,
}

struct Piece {
    outline: Vec<f32>,
    origin: Vec<f32>,
    likeness: f64,
    eyes: Vec<f32>,
}

impl Piece {
    fn new(outline: &[Point], origin: &[Point], corners: &[usize], likeness: f64, eyes: &[(Point, f64)]) -> Self {
        let outline = smooth(outline, corners, FINE);
        let mut seen = vec![];
        for &(at, size) in eyes {
            seen.extend(write(&[at, carry(origin, &outline, at)]));
            seen.push(size as f32);
        }
        Self { outline: write(&outline), origin: write(origin), likeness, eyes: seen }
    }
}

impl Floor {
    fn new(pieces: Vec<Piece>, steps: &[Move], middle: Point, reach: f64) -> Self {
        let moves = spread(steps, middle, reach);
        Self { pieces, colours: paint::colours(steps, &moves), moves }
    }
}

#[wasm_bindgen]
impl Shape {
    /// `points` holds x and y of each point. `reach` is how far the floor goes, where the shape has
    /// an area of one. `eyes` holds x, y and size of each eye. Returns nothing when the points do not
    /// enclose anything.
    #[wasm_bindgen(js_name = from)]
    pub fn from_points(points: &[f32], eyes: &[f32], reach: f64) -> Option<Shape> {
        let goal = Goal::new(&read(points))?;
        let eyes = eyes
            .as_chunks::<3>()
            .0
            .iter()
            .map(|eye| (goal.locate(point(eye[0].into(), eye[1].into())), goal.growth() * f64::from(eye[2])))
            .collect();
        Some(Shape { goal, eyes, reach })
    }

    /// The best tile of one kind, from zero to [`kind_count`].
    pub fn tile(&self, kind: usize) -> Option<Floor> {
        let tile = tiles(&self.goal, KINDS.get(kind)?, NORMAL).into_iter().next()?;
        let piece = Piece::new(
            &tile.outline,
            &self.goal.follow(&tile.places, FINE),
            &tile.corners(),
            tile.likeness,
            &self.eyes,
        );
        Some(Floor::new(vec![piece], &neighbours(&tile), point(0.0, 0.0), self.reach))
    }

    /// The best floor made of this shape and another one.
    pub fn pair(&self, other: &Shape) -> Option<Floor> {
        let found = pair(&self.goal, &other.goal, PAIR)?;
        let [one, two] = found.corners();
        let laid = other.goal.follow(&found.places[1], FINE);
        let laid: Vec<Point> = laid.into_iter().map(|p| found.place.0 * p + found.place.1).collect();
        let (turn, shift) = found.place;
        let eyes: Vec<(Point, f64)> =
            other.eyes.iter().map(|&(at, size)| (turn * at + shift, turn.length() * size)).collect();
        let pieces = vec![
            Piece::new(&found.first, &self.goal.follow(&found.places[0], FINE), &one, found.likeness[0], &self.eyes),
            Piece::new(&found.second, &laid, &two, found.likeness[1], &eyes),
        ];
        Some(Floor::new(pieces, &found.neighbours(), point(0.0, 0.0), self.reach))
    }
}

#[wasm_bindgen]
impl Floor {
    /// How many shapes the floor has: one or two.
    #[wasm_bindgen(getter)]
    pub fn count(&self) -> usize {
        self.pieces.len()
    }

    /// The outline of a piece: x and y of each point.
    pub fn outline(&self, piece: usize) -> Vec<f32> {
        self.pieces[piece].outline.clone()
    }

    /// The silhouette the piece came from, point by point.
    pub fn origin(&self, piece: usize) -> Vec<f32> {
        self.pieces[piece].origin.clone()
    }

    /// Five numbers for each eye: x and y on the silhouette, x and y on the piece, and the size.
    pub fn eyes(&self, piece: usize) -> Vec<f32> {
        self.pieces[piece].eyes.clone()
    }

    /// Shared area over joint area of a piece and its silhouette, from 0 to 1.
    pub fn likeness(&self, piece: usize) -> f64 {
        self.pieces[piece].likeness
    }

    /// Five numbers for each copy, nearest first: 1 when mirrored, the turn and the shift.
    pub fn moves(&self) -> Vec<f32> {
        let numbers = |m: &Move| [f64::from(u8::from(m.mirrored)), m.turn.x, m.turn.y, m.shift.x, m.shift.y];
        self.moves.iter().flat_map(numbers).map(|n| n as f32).collect()
    }

    /// A colour for each copy, from zero. Neighbours have different ones.
    pub fn colours(&self) -> Vec<u8> {
        self.colours.iter().map(|&colour| colour as u8).collect()
    }
}
