//! Fits pairs of outlines: pairs FOLDER NAME NAME... prints each pair and checks the covering.

use std::time::Instant;
use silhouette_tiles::pair::{PAIR, pair};
use silhouette_tiles::{Goal, Point, plane, point};

pub fn read(folder: &str, name: &str) -> Vec<Point> {
    let text = std::fs::read_to_string(format!("{folder}/{name}.txt")).unwrap();
    let numbers: Vec<f64> = text.split_whitespace().map(|n| n.parse().unwrap()).collect();
    numbers.chunks_exact(2).map(|p| point(p[0], p[1])).collect()
}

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
    let args: Vec<String> = std::env::args().skip(1).collect();
    let names = &args[1..];
    for (i, a) in names.iter().enumerate() {
        for b in &names[i + 1..] {
            for mirror in [false, true] {
                let first = Goal::new(&read(&args[0], a)).unwrap();
                let flip = |p: &Point| if mirror { point(-p.x, p.y) } else { *p };
                let second = Goal::new(&read(&args[0], b).iter().map(flip).collect::<Vec<_>>()).unwrap();
                let clock = Instant::now();
                let Some(found) = pair(&first, &second, PAIR) else {
                    println!("{a} {b} {mirror}: none");
                    continue;
                };
                let copies = plane::spread(&found.neighbours(), found.first[0], 7.0);
                let laid: Vec<Vec<Point>> = copies
                    .iter()
                    .flat_map(|m| [&found.first, &found.second].map(|o| o.iter().map(|&p| m.apply(p)).collect()))
                    .collect();
                let wrong = (0..400)
                    .filter(|&n| {
                        let p = point(((n % 20) as f64 + 0.317) / 10.0 - 1.0, ((n / 20) as f64 + 0.713) / 10.0 - 1.0);
                        laid.iter().filter(|o| inside(o, p)).count() != 1
                    })
                    .count();
                println!(
                    "{a} {b} mirror {mirror}: {:.3} {:.3} size {:.2} {:?} wrong {wrong} in {:.2} s",
                    found.likeness[0],
                    found.likeness[1],
                    found.place.0.length(),
                    found.cut.weave,
                    clock.elapsed().as_secs_f64()
                );
            }
        }
    }
}
