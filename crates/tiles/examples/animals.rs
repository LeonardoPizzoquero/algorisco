//! Fits every outline of a folder and checks that the copies cover the plane exactly once.

use std::time::Instant;
use silhouette_tiles::{Goal, KINDS, NORMAL, Point, plane, point, tiles};

fn inside(outline: &[Point], p: Point) -> bool {
    let mut odd = false;
    for (i, &a) in outline.iter().enumerate() {
        let b = outline[(i + 1) % outline.len()];
        if (a.y <= p.y) != (b.y <= p.y) && a.x + (p.y - a.y) / (b.y - a.y) * (b.x - a.x) > p.x {
            odd = !odd;
        }
    }
    odd
}

fn main() {
    let folder = std::env::args().nth(1).expect("a folder of outlines");
    let mut files: Vec<_> = std::fs::read_dir(folder).unwrap().map(|f| f.unwrap().path()).collect();
    files.sort();
    let mut spent = [0.0; 9];
    for file in files {
        let text = std::fs::read_to_string(&file).unwrap();
        let numbers: Vec<f64> = text.split_whitespace().map(|n| n.parse().unwrap()).collect();
        let outline: Vec<Point> = numbers.chunks_exact(2).map(|p| point(p[0], p[1])).collect();
        let goal = Goal::new(&outline).unwrap();
        let mut line = String::new();
        let mut best = (0.0, "-");
        for (i, kind) in KINDS.iter().enumerate() {
            let clock = Instant::now();
            let found = tiles(&goal, kind, NORMAL);
            spent[i] += clock.elapsed().as_secs_f64();
            let Some(tile) = found.first() else {
                line += "   -  ";
                continue;
            };
            let copies = plane::patch(tile, 5.0);
            let laid: Vec<Vec<Point>> = copies.iter().map(|m| tile.outline.iter().map(|&p| m.apply(p)).collect()).collect();
            let wrong = (0..400)
                .filter(|&n| {
                    let p = point(((n % 20) as f64 + 0.317) / 10.0 - 1.0, ((n / 20) as f64 + 0.713) / 10.0 - 1.0);
                    laid.iter().filter(|o| inside(o, p)).count() != 1
                })
                .count();
            line += &format!(" .{:03.0}{}", tile.likeness * 1000.0, if wrong > 0 { format!("!{wrong}") } else { " ".into() });
            if tile.likeness > best.0 {
                best = (tile.likeness, kind.name);
            }
        }
        println!("{:14}{line}  best {:.3} {}", file.file_stem().unwrap().to_string_lossy(), best.0, best.1);
    }
    println!("seconds by kind {spent:.1?}");
}
