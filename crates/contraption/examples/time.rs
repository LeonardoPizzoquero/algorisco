//! Prints how long some machines take to design and to run.

use std::time::Instant;

fn main() {
    for seed in 0..12 {
        let start = Instant::now();
        let machine = chain_reaction::design(seed);
        println!(
            "{seed}: {:.2} s to design, {:.1} s long, floor {:.1}, {} sounds, {:?}",
            start.elapsed().as_secs_f32(),
            machine.open as f32 / chain_reaction::FRAMES as f32,
            machine.floor,
            machine.sounds.len(),
            machine.kinds
        );
    }
    let start = Instant::now();
    let rain = chain_reaction::rain(1);
    let frames = rain.film.len() / rain.count() / 2;
    let mut tops = [0f32; 13];
    for at in rain.end().chunks(2) {
        let column = (at[0] as usize).min(12);
        tops[column] = tops[column].max(at[1]);
    }
    println!(
        "{} marbles, {:.1} s of film in {:.2} s, {tops:.1?}",
        rain.count(),
        frames as f32 / 30.0,
        start.elapsed().as_secs_f32()
    );
}
