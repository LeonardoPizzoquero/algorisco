//! Moves the cut of a tile a little at a time for as long as the tile grows more like the goal.

use crate::fit::{Tile, fit};
use crate::outline::Goal;
use crate::point::Point;

/// Stops after this many moves that helped.
const MOVES: usize = 12;

pub fn climb(goal: &Goal, tile: &mut Tile, rounds: usize) {
    for _ in 0..MOVES {
        let start: Vec<Point> = tile.outline.iter().map(|&p| goal.points[goal.nearest(p, None)]).collect();
        let better = tile
            .cut
            .near(start.len())
            .iter()
            .filter_map(|cut| fit(goal, &start, cut, rounds))
            .max_by(|a, b| a.likeness.total_cmp(&b.likeness));
        match better {
            Some(better) if better.likeness > tile.likeness + 1e-4 => *tile = better,
            _ => return,
        }
    }
}
