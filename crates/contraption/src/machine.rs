//! Puts pieces together by trial: each new piece is simulated, and stays only if the ball leaves it.

use crate::bench::{Bench, Look, Matter, Part, Shape, WOOD};
use crate::chance::Chance;
use crate::piece::{Goal, KINDS, Kind, Piece};
use crate::rain::{TANK, WIDE};

/// Steps of the simulation in one frame.
const PACE: usize = 2;
/// Frames in a second.
pub const FRAMES: usize = 60;
/// The longest time for one piece, in steps.
const PATIENCE: usize = 120 * 7;
/// How far from the middle a piece may leave the ball.
const REACH: f32 = 6.2;
/// The middle of the shaft beside the tank, and half of the room in it.
const SHAFT: f32 = WIDE / 2.0 + 1.35;
const ROOM: f32 = 0.78;
/// How far the lever turns, to each side of level, to open the tank.
const OPEN: f32 = 0.3;
/// From the height of the tank's floor to the lever.
const LEVER: f32 = 1.35;

/// Something that can be heard.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Sound {
    /// When, in frames.
    pub frame: usize,
    /// What was hit.
    pub look: Look,
    /// How hard, from 0 to 1.
    pub force: f32,
    /// The colour or the note of what was hit.
    pub tint: u8,
}

/// A chain reaction that works, and its film.
#[derive(Clone, Debug, PartialEq)]
pub struct Machine {
    /// The kinds of its pieces, in the order in which they move.
    pub kinds: Vec<Kind>,
    /// Everything that can be seen.
    pub parts: Vec<Part>,
    /// The bodies that move.
    pub moving: Vec<usize>,
    /// Where each body is before the start: x, y and turn.
    pub start: Vec<[f32; 3]>,
    /// For each frame, where each moving body is: x, y and turn.
    pub film: Vec<[f32; 3]>,
    /// For each frame, the ball to look at.
    pub leader: Vec<usize>,
    /// The frame in which the lever opens the tank.
    pub open: usize,
    /// The height of the tank's floor.
    pub floor: f32,
    /// 1 when the shaft and the lever are at the right of the tank, and -1 at the left.
    pub side: f32,
    /// The body of the lever.
    pub lever: usize,
    /// What can be heard.
    pub sounds: Vec<Sound>,
}

/// The way down beside the tank, and the lever at its end.
struct Ending {
    side: f32,
    floor: f32,
}

struct Built {
    bench: Bench,
    ball: usize,
    goals: Vec<Goal>,
    lever: Option<usize>,
}

struct Run {
    /// Where the ball was when each piece was done.
    left: Vec<[f32; 2]>,
}

fn build(pieces: &[Piece], ending: Option<&Ending>) -> Built {
    let mut bench = Bench::new();
    let ball = bench.ball(0.0, 0.0, 0.27, 0, 1.8);
    let mut goals: Vec<Goal> = pieces.iter().map(|piece| piece.build(&mut bench)).collect();
    let mut lever = None;
    if let Some(&Ending { side, floor }) = ending {
        let body = shaft(&mut bench, side, floor);
        goals.push(Goal::Turned(body, -side * OPEN, -side));
        lever = Some(body);
    }
    Built { bench, ball, goals, lever }
}

/// Short slopes that lead the ball down beside the tank, and the lever under them.
fn shaft(bench: &mut Bench, side: f32, floor: f32) -> usize {
    let middle = side * SHAFT;
    let (inner, outer) = (middle - side * ROOM, middle + side * ROOM);
    let top = floor + TANK + 1.2;
    bench.board(Look::Shaft, [outer, top + 1.5], [outer, floor - 0.2], 0.06, 0, WOOD);
    bench.board(Look::Shaft, [inner, top - 0.5], [inner, floor - 0.2], 0.06, 0, WOOD);
    let count = 5;
    for i in 0..count {
        let high = top - 1.3 - (TANK - 0.6) * i as f32 / (count - 1) as f32;
        let (from, to) = if i % 2 == 0 { (inner, outer - side * 0.76) } else { (outer, inner + side * 0.76) };
        bench.board(Look::Shelf, [from, high], [to, high - 0.34], 0.05, i as u8, Matter { bounce: 0.3, ..WOOD });
    }
    let (px, py) = (middle - side * 0.6, floor - LEVER);
    let hub = bench.fixed(px, py, 0.0);
    bench.add(hub, Look::Hub, Shape::Disc(0.12), [0.0; 3], 0, WOOD);
    let lever = bench.loose(px, py, side * 0.45);
    let iron = Matter { density: 0.5, friction: 0.9, bounce: 0.0 };
    bench.add(lever, Look::Lever, Shape::Block(1.55, 0.07), [-side * 0.15, 0.0, 0.0], 0, iron);
    bench.add(lever, Look::Rim, Shape::Block(0.05, 0.16), [side * 1.35, 0.2, 0.0], 0, iron);
    bench.add(lever, Look::Rim, Shape::Block(0.05, 0.16), [side * 0.3, 0.2, 0.0], 0, iron);
    bench.hinge(hub, lever, [0.0; 2], Some([-0.55, 0.55]));
    lever
}

/// Runs a machine. Gives nothing if the ball gets stuck or lost.
fn run(built: &mut Built, mut watch: impl FnMut(&Bench, usize, usize)) -> Option<Run> {
    let Built { bench, ball, goals, .. } = built;
    let (mut leader, mut since, mut left) = (*ball, 0, Vec::new());
    for step in 0.. {
        let Some(goal) = goals.get(left.len()) else { break };
        bench.step();
        since += 1;
        let (next, done, patience) = match *goal {
            Goal::Under(body, height) => {
                let next = body.unwrap_or(leader);
                (next, bench.place(next)[1] < height, PATIENCE)
            }
            Goal::Turned(body, angle, sign) => (leader, (bench.place(body)[2] - angle) * sign > 0.0, 3 * PATIENCE),
        };
        if done {
            if since < 50 {
                return None;
            }
            (leader, since) = (next, 0);
            let [x, y, _] = bench.place(next);
            left.push([x, y]);
        } else if since > patience || bench.place(leader)[0].abs() > SHAFT + 1.0 {
            return None;
        }
        watch(bench, step, leader);
    }
    Some(Run { left })
}

/// Designs a machine. The same seed gives the same machine.
pub fn design(seed: u32) -> Machine {
    let mut chance = Chance::new(seed);
    loop {
        if let Some(machine) = attempt(&mut chance) {
            return machine;
        }
    }
}

fn attempt(chance: &mut Chance) -> Option<Machine> {
    let mut waiting = KINDS.to_vec();
    chance.shuffle(&mut waiting);
    let mut pieces: Vec<Piece> = Vec::new();
    // Where the ball arrives at each piece, and at the next one.
    let mut arrivals = vec![[0.0, 0.0]];
    let mut failures = 0;
    for _ in 0..90 {
        let &at = arrivals.last()?;
        if waiting.is_empty() {
            return (0..12).find_map(|_| finish(&pieces, at, chance));
        }
        // After two failures, another kind may fit better here.
        let pick = (failures / 2) % waiting.len();
        pieces.push(Piece::any(waiting[pick], at, chance));
        match run(&mut build(&pieces, None), |_, _, _| {}).and_then(|run| run.left.last().copied()) {
            Some(end) if end[0].abs() < REACH => {
                arrivals.push(end);
                waiting.remove(pick);
                failures = 0;
            }
            _ => {
                pieces.pop();
                failures += 1;
            }
        }
        // Nothing fits here: the last piece has to go.
        if failures > 2 * waiting.len() + 2
            && let Some(last) = pieces.pop()
        {
            arrivals.pop();
            waiting.push(last.kind);
            failures = 0;
        }
    }
    None
}

/// Leads the ball to the shaft, down to the lever, and records everything.
fn finish(pieces: &[Piece], at: [f32; 2], chance: &mut Chance) -> Option<Machine> {
    let side = if at[0] > 0.0 { 1.0 } else { -1.0 };
    let (from, slope) = ([at[0] - side * 0.9, at[1] - 1.3], chance.between(0.17, 0.27));
    let to = side * (SHAFT - ROOM + 0.1);
    let end = from[1] - (to - from[0]).abs() * slope;
    let floor = end - 0.35 - TANK - 1.2;
    let mut built = build(pieces, Some(&Ending { side, floor }));
    let bench = &mut built.bench;
    bench.board(Look::Ruler, from, [to, end], 0.09, chance.below(8) as u8, WOOD);
    bench.board(Look::Stop, from, [from[0] - side * 0.1, from[1] + 0.85], 0.07, 0, WOOD);

    let lever = built.lever?;
    let parts = built.bench.parts.clone();
    let start: Vec<[f32; 3]> = (0..built.bench.bodies.len()).map(|body| built.bench.place(body)).collect();
    let moving: Vec<usize> = (0..start.len()).filter(|&body| built.bench.moves(body)).collect();
    let (mut film, mut leaders, mut sounds) = (Vec::new(), Vec::new(), Vec::new());
    let mut ear = Ear::new(&parts, &moving);
    run(&mut built, |bench, step, leader| {
        ear.listen(bench, step / PACE, &mut sounds);
        if step % PACE == 0 {
            film.extend(moving.iter().map(|&body| bench.place(body)));
            leaders.push(leader);
        }
    })?;
    let kinds = pieces.iter().map(|piece| piece.kind).collect();
    Some(Machine {
        kinds,
        parts,
        open: leaders.len(),
        moving,
        start,
        film,
        leader: leaders,
        floor,
        side,
        lever,
        sounds,
    })
}

/// Hears the knocks: a sudden change of speed near a part.
struct Ear {
    parts: Vec<Part>,
    balls: Vec<(usize, [f32; 2], usize)>,
    dominoes: Vec<(usize, u8, bool)>,
}

impl Ear {
    fn new(parts: &[Part], moving: &[usize]) -> Self {
        let of = |look| parts.iter().filter(move |part| part.look == look && moving.contains(&part.body));
        Ear {
            balls: of(Look::Ball).map(|part| (part.body, [0.0; 2], 0)).collect(),
            dominoes: of(Look::Domino).map(|part| (part.body, part.tint, false)).collect(),
            parts: parts.to_vec(),
        }
    }

    fn listen(&mut self, bench: &Bench, frame: usize, sounds: &mut Vec<Sound>) {
        for (body, tint, fallen) in &mut self.dominoes {
            if !*fallen && bench.place(*body)[2].abs() > 0.3 {
                *fallen = true;
                sounds.push(Sound { frame, look: Look::Domino, force: 0.6, tint: *tint });
            }
        }
        for (body, before, heard) in &mut self.balls {
            let now = bench.speed(*body);
            let jump = (now[0] - before[0]).hypot(now[1] - before[1]);
            *before = now;
            if jump < 0.9 || frame < *heard + 4 {
                continue;
            }
            *heard = frame;
            let [x, y, _] = bench.place(*body);
            let near = self.parts.iter().filter(|part| part.body != *body && part.look != Look::Cord);
            let hit = near.min_by(|a, b| away(bench, a, x, y).total_cmp(&away(bench, b, x, y)));
            if let Some(part) = hit {
                sounds.push(Sound { frame, look: part.look, force: (jump / 9.0).min(1.0), tint: part.tint });
            }
        }
    }
}

/// How far a point is from a part.
fn away(bench: &Bench, part: &Part, x: f32, y: f32) -> f32 {
    let [bx, by, turn] = bench.place(part.body);
    let (sin, cos) = turn.sin_cos();
    let (dx, dy) = (x - bx, y - by);
    let (u, v) = (dx * cos + dy * sin - part.place[0], dy * cos - dx * sin - part.place[1]);
    let (sin, cos) = part.place[2].sin_cos();
    let (u, v) = (u * cos + v * sin, v * cos - u * sin);
    match part.shape {
        Shape::Disc(radius) => u.hypot(v) - radius,
        Shape::Block(wide, high) => (u.abs() - wide).max(0.0).hypot((v.abs() - high).max(0.0)),
    }
}
