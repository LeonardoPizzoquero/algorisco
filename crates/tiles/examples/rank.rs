//! Ranks the outlines of a folder by how much like them a tile can be. Resumes when run again.
//!
//! rank FOLDER RESULT [points cuts climbs] [names, one per line, on standard input when `-`]

use silhouette_tiles::{Effort, Goal, KINDS, Point, point, tiles};
use std::collections::HashSet;
use std::fs;
use std::io::Write;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let number = |i: usize, usual: usize| args.get(i).map_or(usual, |n| n.parse().expect("a number"));
    let effort = Effort { points: number(2, 60), cuts: number(3, 4), rounds: 12, climbs: number(4, 1) };
    let only: Option<HashSet<String>> =
        (args.last().unwrap() == "-").then(|| std::io::stdin().lines().map(Result::unwrap).collect());
    let done: HashSet<String> = fs::read_to_string(&args[1])
        .unwrap_or_default()
        .lines()
        .map(|line| line.split('\t').next().unwrap().to_owned())
        .collect();
    let mut files: Vec<_> = fs::read_dir(&args[0]).unwrap().map(|f| f.unwrap().path()).collect();
    files.sort();
    let name = |file: &std::path::Path| file.file_stem().unwrap().to_string_lossy().into_owned();
    files.retain(|f| !done.contains(&name(f)) && only.as_ref().is_none_or(|o| o.contains(&name(f))));
    let result = Mutex::new(fs::OpenOptions::new().create(true).append(true).open(&args[1]).unwrap());
    let next = AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                while let Some(file) = files.get(next.fetch_add(1, Ordering::SeqCst)) {
                    let text = fs::read_to_string(file).unwrap();
                    let numbers: Vec<f64> = text.split_whitespace().map(|n| n.parse().unwrap()).collect();
                    let outline: Vec<Point> = numbers.as_chunks::<2>().0.iter().map(|p| point(p[0], p[1])).collect();
                    let mut line = name(file);
                    let best = Goal::new(&outline).and_then(|goal| {
                        KINDS
                            .iter()
                            .filter_map(|kind| tiles(&goal, kind, effort).into_iter().next())
                            .max_by(|a, b| a.likeness.total_cmp(&b.likeness))
                    });
                    if let Some(tile) = best {
                        let edges: Vec<String> = tile.cut.edges.iter().map(|e| format!("{},{}", e.0, e.1)).collect();
                        let points: Vec<String> =
                            tile.outline.iter().map(|p| format!("{:.4},{:.4}", p.x, p.y)).collect();
                        line += &format!(
                            "\t{:.4}\t{}\t{}\t{:.5},{:.5}\t{}",
                            tile.likeness,
                            tile.cut.kind.name,
                            edges.join(" "),
                            tile.mirror.x,
                            tile.mirror.y,
                            points.join(" ")
                        );
                    } else {
                        line += "\t0";
                    }
                    writeln!(result.lock().unwrap(), "{line}").unwrap();
                }
            });
        }
    });
}
