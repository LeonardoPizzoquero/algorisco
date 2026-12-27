//! Every machine has to work, and every marble has to end in the picture.

use chain_reaction::rain::{HIGH, WIDE};
use chain_reaction::{Look, Machine, design, rain};

fn at(machine: &Machine, frame: usize, body: usize) -> [f32; 3] {
    let place = machine.moving.iter().position(|&moving| moving == body).expect("a body that moves");
    machine.film[frame * machine.moving.len() + place]
}

#[test]
fn the_movement_goes_through_every_piece_to_the_lever() {
    for seed in 0..12 {
        let machine = design(seed);
        let mut kinds: Vec<_> = machine.kinds.iter().map(|kind| format!("{kind:?}")).collect();
        kinds.sort();
        kinds.dedup();
        assert_eq!(kinds.len(), 8, "seed {seed} repeats a piece");
        assert_eq!(machine.film.len(), machine.open * machine.moving.len());
        assert_eq!(machine.leader.len(), machine.open);

        let last = machine.open - 1;
        let ball = at(&machine, last, machine.leader[last]);
        assert!((machine.floor - ball[1] - 1.35).abs() < 0.9, "seed {seed}: the ball is at {ball:?}");
        let turned = at(&machine, last, machine.lever)[2] - at(&machine, 0, machine.lever)[2];
        assert!(turned * machine.side < -0.3, "seed {seed}: the lever turned {turned}");
        assert!((15..=60).contains(&(machine.open / 60)), "seed {seed} takes {} s", machine.open / 60);
    }
}

#[test]
fn all_dominoes_fall() {
    for seed in 0..12 {
        let machine = design(seed);
        for part in machine.parts.iter().filter(|part| part.look == Look::Domino) {
            assert!(at(&machine, machine.open - 1, part.body)[2].abs() > 0.5, "a domino of seed {seed} stands");
        }
    }
}

#[test]
fn the_same_seed_gives_the_same_machine() {
    assert_eq!(design(5), design(5));
    assert_ne!(design(5).kinds, design(6).kinds);
    assert_eq!(rain(5), rain(5));
}

#[test]
fn the_marbles_fill_the_picture() {
    let rain = rain(3);
    let end = rain.end();
    let mut tops = [0f32; WIDE as usize];
    for (at, radius) in end.chunks(2).zip(&rain.radii) {
        assert!(at[0] >= radius - 1e-3 && at[0] <= WIDE - radius + 1e-3 && at[1] >= radius - 1e-3);
        let top = &mut tops[(at[0] as usize).min(WIDE as usize - 1)];
        *top = top.max(at[1]);
    }
    assert!(tops.iter().all(|top| (HIGH - 1.0..HIGH + 0.3).contains(top)), "the top is not level: {tops:?}");
}

#[test]
fn the_marbles_hardly_overlap() {
    let rain = rain(4);
    let end: Vec<_> = rain.end().chunks(2).collect();
    let mut deepest = 0f32;
    for (i, a) in end.iter().enumerate() {
        for (j, b) in end.iter().enumerate().skip(i + 1) {
            let need = rain.radii[i] + rain.radii[j];
            deepest = deepest.max(1.0 - (a[0] - b[0]).hypot(a[1] - b[1]) / need);
        }
    }
    assert!(deepest < 0.25, "two marbles share {deepest} of their size");
}
