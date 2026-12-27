//! Finds the outline of the largest dark patch of a picture.

use crate::point::{Point, point};

/// Walks around the largest connected patch of `true` cells of a picture `wide` cells wide. The
/// outline is smoothed a little, so that it does not follow the corners of the cells. Holes in the
/// patch are ignored. `None` when nothing is `true`.
pub fn trace(cells: &[bool], wide: usize) -> Option<Vec<Point>> {
    let high = cells.len() / wide.max(1);
    let mut patch = vec![0_u32; wide * high];
    let (mut largest, mut most, mut patches) = (0, 0, 0);
    for start in 0..wide * high {
        if !cells[start] || patch[start] != 0 {
            continue;
        }
        patches += 1;
        patch[start] = patches;
        let mut waiting = vec![start];
        let mut size = 0;
        while let Some(at) = waiting.pop() {
            size += 1;
            let (x, y) = (at % wide, at / wide);
            let next = [
                (x > 0).then(|| at - 1),
                (x + 1 < wide).then(|| at + 1),
                (y > 0).then(|| at - wide),
                (y + 1 < high).then(|| at + wide),
            ];
            for near in next.into_iter().flatten() {
                if cells[near] && patch[near] == 0 {
                    patch[near] = patches;
                    waiting.push(near);
                }
            }
        }
        if size > most {
            (largest, most) = (patches, size);
        }
    }
    let first = patch.iter().position(|&p| p != 0 && p == largest)?;
    let full = |x: i64, y: i64| {
        x >= 0 && y >= 0 && x < wide as i64 && y < high as i64 && patch[y as usize * wide + x as usize] == largest
    };
    // Walks along the sides of the cells with the patch on the right, y pointing down.
    let (mut x, mut y) = ((first % wide) as i64, (first / wide) as i64);
    let start = (x, y);
    let (mut dx, mut dy) = (1_i64, 0_i64);
    let mut corners = vec![];
    loop {
        corners.push(point(x as f64, -(y as f64)));
        (x, y) = (x + dx, y + dy);
        // The cells ahead, on the left and on the right of the walk.
        let left = full(x + (dx + dy - 1) / 2, y + (dy - dx - 1) / 2);
        let right = full(x + (dx - dy - 1) / 2, y + (dy + dx - 1) / 2);
        if left && right {
            (dx, dy) = (dy, -dx);
        } else if !right {
            (dx, dy) = (-dy, dx);
        }
        if (x, y) == start && (dx, dy) == (1, 0) {
            break;
        }
    }
    let count = corners.len();
    let middle = |points: &[Point], i: usize| (points[i] + points[(i + 1) % count]).scale(0.5);
    for _ in 0..4 {
        corners = (0..count).map(|i| middle(&corners, i)).collect();
    }
    Some(corners)
}
