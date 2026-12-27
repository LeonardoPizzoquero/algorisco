//! Lays copies of a tile side by side.

use crate::fit::Tile;
use crate::kind::Link;
use crate::point::{Point, ZERO, point};

/// A way of moving the plane without bending it: mirror, then turn, then shift.
#[derive(Clone, Copy, Debug)]
pub struct Move {
    /// Mirrored across the x axis first.
    pub mirrored: bool,
    /// Then turned, as a point at distance one.
    pub turn: Point,
    /// Then moved.
    pub shift: Point,
}

/// The move that changes nothing.
pub const STAY: Move = Move { mirrored: false, turn: Point { x: 1.0, y: 0.0 }, shift: ZERO };

impl Move {
    /// Where a point goes.
    pub fn apply(self, p: Point) -> Point {
        self.turn * if self.mirrored { p.conj() } else { p } + self.shift
    }

    /// First `other`, then this one.
    pub fn after(self, other: Self) -> Self {
        let turn = if self.mirrored { other.turn.conj() } else { other.turn };
        Self { mirrored: self.mirrored != other.mirrored, turn: self.turn * turn, shift: self.apply(other.shift) }
    }

    /// Both moves leave a shape facing the same way.
    pub fn faces_like(self, other: Self) -> bool {
        self.mirrored == other.mirrored && (self.turn - other.turn).power() < 1e-6
    }

    fn same(self, other: Self) -> bool {
        self.faces_like(other) && (self.shift - other.shift).power() < 1e-6
    }
}

/// The moves that take the tile to the neighbours it shares an edge with.
pub fn neighbours(tile: &Tile) -> Vec<Move> {
    let count = tile.outline.len();
    let ends = |i: usize| {
        let (at, long) = tile.cut.edges[i];
        (tile.outline[at % count], tile.outline[(at + long) % count])
    };
    let long = |i: usize| tile.cut.edges[i].1;
    let mut moves = vec![];
    for &link in tile.cut.kind.links {
        match link {
            Link::Flip(a) if long(a) > 0 => {
                let (from, to) = ends(a);
                moves.push(Move { mirrored: false, turn: point(-1.0, 0.0), shift: from + to });
            }
            Link::Shift(a, b) if long(a) > 0 => {
                let shift = ends(a).0 - ends(b).1;
                moves.push(Move { shift, ..STAY });
                moves.push(Move { shift: -shift, ..STAY });
            }
            Link::Turn(a, b, degrees) if long(a) > 0 => {
                let corner = ends(a).1;
                for angle in [degrees, -degrees] {
                    let turn = Point::from_degrees(angle);
                    moves.push(Move { mirrored: false, turn, shift: corner - turn * corner });
                }
                debug_assert_eq!(ends(b).0, corner);
            }
            Link::Glide(a, b, other) if long(a) > 0 => {
                let turn = if other { -tile.mirror } else { tile.mirror };
                for (from, to) in [(a, b), (b, a)] {
                    let shift = ends(to).0 - turn * ends(from).0.conj();
                    moves.push(Move { mirrored: true, turn, shift });
                }
            }
            _ => {}
        }
    }
    moves
}

/// The copies whose middle lies within `reach` of the tile's middle, nearest first.
pub fn patch(tile: &Tile, reach: f64) -> Vec<Move> {
    let middle = tile.outline.iter().fold(ZERO, |sum, &p| sum + p).scale(1.0 / tile.outline.len() as f64);
    spread(&neighbours(tile), middle, reach)
}

/// Repeats `steps` for as long as they leave `middle` within `reach` of where it was.
pub fn spread(steps: &[Move], middle: Point, reach: f64) -> Vec<Move> {
    let far = |copy: Move| (copy.apply(middle) - middle).power();
    let mut copies = vec![STAY];
    let mut next = 0;
    while next < copies.len() && copies.len() < 4000 {
        for &step in steps {
            let copy = copies[next].after(step);
            if far(copy) <= reach * reach && !copies.iter().any(|&other| other.same(copy)) {
                copies.push(copy);
            }
        }
        next += 1;
    }
    copies.sort_by(|&a, &b| far(a).total_cmp(&far(b)));
    copies
}
