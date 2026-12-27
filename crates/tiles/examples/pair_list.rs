//! Fits the pairs named on standard input: pair_list FOLDER < "first second mirrored(0 or 1)" lines.

use silhouette_tiles::pair::{PAIR, pair};
use silhouette_tiles::{Goal, Point, point};
use std::io::BufRead;
use std::sync::atomic::{AtomicUsize, Ordering};

fn main() {
    let folder = std::env::args().nth(1).expect("a folder of outlines");
    let lines: Vec<String> = std::io::stdin().lock().lines().map(Result::unwrap).collect();
    let next = AtomicUsize::new(0);
    let read = |name: &str, mirrored: bool| {
        let text = std::fs::read_to_string(format!("{folder}/{name}.txt")).unwrap();
        let numbers: Vec<f64> = text.split_whitespace().map(|n| n.parse().unwrap()).collect();
        let side = if mirrored { -1.0 } else { 1.0 };
        let outline: Vec<Point> = numbers.as_chunks::<2>().0.iter().map(|p| point(side * p[0], p[1])).collect();
        Goal::new(&outline).unwrap()
    };
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                while let Some(line) = lines.get(next.fetch_add(1, Ordering::SeqCst)) {
                    let words: Vec<&str> = line.split_whitespace().collect();
                    let mirrored = words[2] == "1";
                    if let Some(found) = pair(&read(words[0], false), &read(words[1], mirrored), PAIR) {
                        let [one, two] = found.likeness;
                        println!("{:.4} {one:.4} {two:.4} {:.2} {line}", found.worst(), found.place.0.length());
                    }
                }
            });
        }
    });
}
