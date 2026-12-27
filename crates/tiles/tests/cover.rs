//! Whatever the shape and the kind of tiling, the copies cover the plane once and only once.

use silhouette_tiles::pair::{PAIR, PairEffort, pair};
use silhouette_tiles::plane::{Move, neighbours, patch, spread};
use silhouette_tiles::{Effort, Goal, KINDS, Point, area, crosses_itself, paint::colours, point, smooth, tiles, trace};

const QUICK: Effort = Effort { points: 48, cuts: 6, rounds: 12, climbs: 1 };

/// A blob with `arms` waves, different for each seed.
fn blob(seed: f64, arms: f64) -> Goal {
    let ring: Vec<Point> = (0..200)
        .map(|i| {
            let angle = f64::from(i) * std::f64::consts::TAU / 200.0;
            let wave = 1.0 + 0.3 * (arms * angle + seed).sin() + 0.15 * (2.0 * angle + 3.0 * seed).cos();
            point(1.3 * wave * angle.cos(), wave * angle.sin())
        })
        .collect();
    Goal::new(&ring).unwrap()
}

fn inside(outline: &[Point], p: Point) -> bool {
    let sides = outline.iter().zip(outline.iter().cycle().skip(1));
    let hits =
        sides.filter(|(a, b)| (a.y <= p.y) != (b.y <= p.y) && a.x + (p.y - a.y) / (b.y - a.y) * (b.x - a.x) > p.x);
    hits.count() % 2 == 1
}

fn assert_covers(shapes: &[&[Point]], copies: &[Move], what: &str) {
    let laid: Vec<Vec<Point>> =
        copies.iter().flat_map(|m| shapes.iter().map(|s| s.iter().map(|&p| m.apply(p)).collect())).collect();
    for i in 0..900 {
        let p = point(f64::from(i % 30) / 12.0 - 1.21, f64::from(i / 30) / 12.0 - 1.19);
        let times = laid.iter().filter(|outline| inside(outline, p)).count();
        assert_eq!(times, 1, "{what}: {p:?} is covered {times} times");
    }
}

#[test]
fn every_kind_covers_the_plane() {
    let mut seen = 0;
    for kind in &KINDS {
        for (seed, arms) in [(0.4, 3.0), (1.7, 4.0), (2.9, 5.0)] {
            let Some(tile) = tiles(&blob(seed, arms), kind, QUICK).into_iter().next() else {
                continue;
            };
            seen += 1;
            let copies = patch(&tile, 5.5);
            assert_covers(&[&tile.outline], &copies, kind.name);
            assert_covers(&[&smooth(&tile.outline, &tile.corners(), 4)], &copies, kind.name);
        }
    }
    assert!(seen >= 25, "only {seen} of 27 shapes became tiles");
}

#[test]
fn neighbours_never_share_a_colour() {
    for kind in &KINDS {
        let Some(tile) = tiles(&blob(0.4, 3.0), kind, QUICK).into_iter().next() else {
            continue;
        };
        let steps = neighbours(&tile);
        let copies = patch(&tile, 5.0);
        let found = colours(&steps, &copies);
        assert!(found.iter().max().unwrap() < &4, "{} needs {found:?}", kind.name);
        for (copy, colour) in copies.iter().zip(&found) {
            for step in &steps {
                let next = copy.after(*step);
                let other = copies.iter().position(|m| m.faces_like(next) && (m.shift - next.shift).length() < 1e-3);
                assert!(other.is_none_or(|i| found[i] != *colour), "{}: two neighbours in one colour", kind.name);
            }
        }
    }
}

#[test]
fn two_shapes_cover_the_plane_together() {
    let effort = PairEffort { points: 24, climbs: 1, moves: 3, ..PAIR };
    let mut seen = 0;
    for (a, b) in [(0.4, 1.7), (1.7, 2.9), (2.9, 4.1), (0.4, 5.0)] {
        let Some(found) = pair(&blob(a, 3.0), &blob(b, 4.0), effort) else {
            continue;
        };
        seen += 1;
        let copies = spread(&found.neighbours(), found.first[0], 9.0);
        assert_covers(&[&found.first, &found.second], &copies, "pair");
        let [one, two] = found.corners();
        assert_covers(&[&smooth(&found.first, &one, 3), &smooth(&found.second, &two, 3)], &copies, "smooth pair");
    }
    assert!(seen >= 3, "only {seen} of 4 pairs fit together");
}

#[test]
fn a_shape_that_already_tiles_stays_as_it_is() {
    let square = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)].map(|(x, y)| point(x, y));
    let goal = Goal::new(&square).unwrap();
    let best = &tiles(&goal, &KINDS[3], QUICK)[0];
    assert!(best.likeness > 0.985, "{}", best.likeness);
}

#[test]
fn a_line_is_not_a_shape() {
    assert!(Goal::new(&[point(0.0, 0.0), point(1.0, 1.0), point(2.0, 2.0)]).is_none());
}

#[test]
fn a_picture_becomes_an_outline() {
    let (wide, high) = (60, 40);
    // A disc with a hole, next to a smaller speck.
    let cells: Vec<bool> = (0..wide * high)
        .map(|i| {
            let (x, y) = ((i % wide) as f64 - 22.0, (i / wide) as f64 - 20.0);
            let away = x.hypot(y);
            (4.0..15.0).contains(&away) || (x > 30.0 && y > 12.0)
        })
        .collect();
    let outline = trace(&cells, wide).unwrap();
    let size = area(&outline).abs();
    assert!((size - 225.0 * std::f64::consts::PI).abs() < 25.0, "{size}");
    assert!(!crosses_itself(&outline));
    assert!(trace(&[false; 12], 4).is_none());
}
