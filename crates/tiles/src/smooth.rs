//! Rounds an outline between its corners, the same way on both sides of every shared edge.

use crate::point::Point;

/// `by` points for each one, along curves that go through all of them. `corners` are the points
/// where edges meet: they stay sharp, so that neighbours still touch there.
pub fn smooth(outline: &[Point], corners: &[usize], by: usize) -> Vec<Point> {
    let count = outline.len();
    let mut sharp = vec![corners.is_empty(); count];
    corners.iter().for_each(|&at| sharp[at % count] = true);
    let at = |i: usize| outline[i % count];
    // Half the way from the point before to the point after, which is the same walked backwards.
    let lean = |i: usize| (at(i + 1) - at(i + count - 1)).scale(0.5);
    let mut fine = Vec::with_capacity(count * by);
    for i in 0..count {
        let (from, to) = (at(i), at(i + 1));
        let step = to - from;
        let start = if sharp[i] { step } else { lean(i) };
        let end = if sharp[(i + 1) % count] { step } else { lean(i + 1) };
        for part in 0..by {
            let t = part as f64 / by as f64;
            let (u, v) = (t * t * (3.0 - 2.0 * t), t * (1.0 - t));
            fine.push(from + step.scale(u) + start.scale(v * (1.0 - t)) - end.scale(v * t));
        }
    }
    fine
}

/// Where a point inside `from` lies after the outline was bent into `to`, point by point.
pub fn carry(from: &[Point], to: &[Point], inside: Point) -> Point {
    let (mut shift, mut whole) = (crate::point::ZERO, 0.0);
    for (&a, &b) in from.iter().zip(to) {
        let weight = 1.0 / ((a - inside).power().powi(2) + 1e-9);
        shift = shift + (b - a).scale(weight);
        whole += weight;
    }
    inside + shift.scale(1.0 / whole)
}
