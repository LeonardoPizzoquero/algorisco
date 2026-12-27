//! Turns a silhouette into the most similar tile that covers the plane without gaps or overlaps,
//! or two silhouettes into tiles that cover it together.
//!
//! ```
//! use silhouette_tiles::{Goal, KINDS, NORMAL, plane, point, tiles};
//!
//! // An arrow.
//! let corners = [(0.0, 0.0), (2.0, 0.5), (2.0, 0.0), (3.0, 1.0), (2.0, 2.0), (2.0, 1.5), (0.0, 2.0)];
//! let goal = Goal::new(&corners.map(|(x, y)| point(x, y))).unwrap();
//! let best = &tiles(&goal, &KINDS[3], NORMAL)[0];
//! assert!(best.likeness > 0.8);
//! // Where to put the copies.
//! assert!(plane::patch(best, 4.0).len() > 20);
//! ```

mod climb;
mod fit;
mod kind;
mod outline;
pub mod pair;
pub mod paint;
pub mod plane;
mod point;
mod search;
mod smooth;
mod trace;

pub use fit::Tile;
pub use kind::{KINDS, Kind, Link, Template};
pub use outline::{Goal, area, crosses_itself, even, overlap};
pub use point::{Point, point};
pub use smooth::{carry, smooth};
pub use trace::trace;

/// How hard to look.
#[derive(Clone, Copy, Debug)]
pub struct Effort {
    /// Points on the outline of the tile.
    pub points: usize,
    /// Ways of cutting the outline that are bent into a tile, for each kind.
    pub cuts: usize,
    /// Rounds of bending.
    pub rounds: usize,
    /// Tiles of each kind whose cut is then moved step by step while the likeness grows.
    pub climbs: usize,
}

/// About a third of a second for each kind.
pub const NORMAL: Effort = Effort { points: 90, cuts: 8, rounds: 15, climbs: 2 };

/// The tiles of one kind most like the goal, best first.
pub fn tiles(goal: &Goal, kind: &'static Kind, effort: Effort) -> Vec<Tile> {
    let start = even(&goal.points, effort.points, 0.0);
    let cuts = search::best_cuts(&start, kind, effort.cuts);
    let mut found: Vec<Tile> = cuts.iter().filter_map(|(_, cut)| fit::fit(goal, &start, cut, effort.rounds)).collect();
    found.sort_by(|a, b| b.likeness.total_cmp(&a.likeness));
    for tile in found.iter_mut().take(effort.climbs) {
        climb::climb(goal, tile, effort.rounds / 3);
    }
    found.sort_by(|a, b| b.likeness.total_cmp(&a.likeness));
    found
}
