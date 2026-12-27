//! The marbles: they rest in a tank, and rain through the holes of its floor into the frame of a picture.

use crate::chance::Chance;

/// The width of the tank and of the picture.
pub const WIDE: f32 = 13.0;
/// The height of the tank.
pub const TANK: f32 = 18.0;
/// The height of the picture.
pub const HIGH: f32 = 16.25;
/// From the bottom of the picture to the floor of the tank.
pub const DROP: f32 = HIGH + 3.4;
/// The holes in the floor of the tank, and half of the width of each one.
pub const HOLES: usize = 6;
/// Half of the width of a hole.
pub const HOLE: f32 = 0.52;
/// How high the floor rises between two holes, like a small roof, so that no marble stays there.
pub const ROOF: f32 = 0.5;

const RADIUS: f32 = 0.105;
/// The part of the picture that discs of these sizes can cover.
const PACKED: f32 = 0.89;
const STEPS: usize = 4;
const H: f32 = 1.0 / (60.0 * STEPS as f32);
const PULL: f32 = 9.81;
const FASTEST: f32 = 16.0;

/// The film of the marbles, at 30 frames in a second.
#[derive(Clone, Debug, PartialEq)]
pub struct Rain {
    /// The radius of each marble.
    pub radii: Vec<f32>,
    /// For each frame, x and y of each marble, from the lower left corner of the picture.
    pub film: Vec<f32>,
}

impl Rain {
    /// How many marbles there are.
    pub fn count(&self) -> usize {
        self.radii.len()
    }

    /// Where the marbles are in the end.
    pub fn end(&self) -> &[f32] {
        &self.film[self.film.len() - 2 * self.count()..]
    }
}

struct Marbles {
    at: Vec<[f32; 2]>,
    speed: Vec<[f32; 2]>,
    radii: Vec<f32>,
    cells: Cells,
}

/// Lets the marbles fall until they rest.
pub fn rain(seed: u32) -> Rain {
    let mut chance = Chance::new(seed ^ 0x5EED);
    let area = WIDE * HIGH * PACKED;
    let (mut radii, mut covered) = (Vec::new(), 0.0);
    while covered < area {
        let radius = RADIUS * chance.between(0.92, 1.08);
        covered += std::f32::consts::PI * radius * radius;
        radii.push(radius);
    }
    // Rows in the tank, a little loose, which settle before the film starts.
    let pitch = RADIUS * 2.12;
    let columns = ((WIDE - 2.0 * RADIUS) / pitch) as usize;
    let at = (0..radii.len())
        .map(|i| {
            let (row, column) = (i / columns, i % columns);
            let shift = if row % 2 == 0 { 0.0 } else { pitch / 2.0 };
            let x = RADIUS * 1.1 + shift + column as f32 * pitch + chance.between(-0.01, 0.01);
            [x.min(WIDE - RADIUS), DROP + ROOF + RADIUS * 1.6 + row as f32 * pitch * 0.9]
        })
        .collect();
    let mut marbles = Marbles { at, speed: vec![[0.0; 2]; radii.len()], radii, cells: Cells::new() };
    for _ in 0..40 {
        marbles.frame(false);
    }
    let mut film = Vec::new();
    marbles.show(&mut film);
    let mut calm = 0;
    for frame in 0..60 * 20 {
        marbles.frame(true);
        if frame % 2 == 1 {
            marbles.show(&mut film);
        }
        let above = marbles.at.iter().any(|at| at[1] > HIGH + 1.0);
        calm = if above { 0 } else { calm + 1 };
        if calm > 75 {
            break;
        }
    }
    Rain { radii: marbles.radii, film }
}

impl Marbles {
    fn show(&self, film: &mut Vec<f32>) {
        film.extend(self.at.iter().flatten());
    }

    fn frame(&mut self, open: bool) {
        for _ in 0..STEPS {
            let before = self.at.clone();
            for (at, speed) in self.at.iter_mut().zip(&mut self.speed) {
                speed[1] = (speed[1] - PULL * H).max(-FASTEST);
                at[0] += speed[0] * H;
                at[1] += speed[1] * H;
            }
            self.cells.fill(&self.at);
            for _ in 0..2 {
                self.part();
                self.hold(open);
            }
            for ((at, before), speed) in self.at.iter().zip(&before).zip(&mut self.speed) {
                // A little is lost at each step, as if they rubbed against each other.
                speed[0] = (at[0] - before[0]) / H * 0.996;
                speed[1] = (at[1] - before[1]) / H * 0.999;
            }
        }
    }

    /// Moves marbles that touch away from each other.
    fn part(&mut self) {
        let Marbles { at, radii, cells, .. } = self;
        for &(a, b) in &cells.pairs {
            let (a, b) = (a as usize, b as usize);
            let (dx, dy) = (at[b][0] - at[a][0], at[b][1] - at[a][1]);
            let need = radii[a] + radii[b];
            let far = dx * dx + dy * dy;
            if far >= need * need || far < 1e-12 {
                continue;
            }
            let far = far.sqrt();
            let push = (need - far) / far * 0.48;
            at[a][0] -= dx * push;
            at[a][1] -= dy * push;
            at[b][0] += dx * push;
            at[b][1] += dy * push;
        }
    }

    /// Keeps the marbles inside the walls and on the floors.
    fn hold(&mut self, open: bool) {
        let pitch = WIDE / HOLES as f32;
        // The slope from the edge of a hole to the ridge, and the direction out of it.
        let slope = [pitch / 2.0 - HOLE, ROOF];
        let long = slope[0].hypot(slope[1]);
        let out = [-slope[1] / long, slope[0] / long];
        for (at, &radius) in self.at.iter_mut().zip(&self.radii) {
            at[0] = at[0].clamp(radius, WIDE - radius);
            at[1] = at[1].max(radius);
            let high = at[1] - DROP;
            if !(-radius..ROOF + radius).contains(&high) {
                continue;
            }
            // From the middle of the closest hole.
            let hole = ((at[0] / pitch).floor() + 0.5) * pitch;
            let side = (at[0] - hole).signum();
            let across = (at[0] - hole).abs() - HOLE;
            if !open && high < radius {
                at[1] = DROP + radius;
            }
            let along = across * slope[0] + high * slope[1];
            if along >= 0.0 {
                let far = across * out[0] + high * out[1];
                if (-radius..radius).contains(&far) {
                    at[0] += side * out[0] * (radius - far);
                    at[1] += out[1] * (radius - far);
                }
            } else {
                let far = across.hypot(high);
                if far < radius && far > 1e-6 {
                    let push = (radius - far) / far;
                    at[0] += side * across * push;
                    at[1] += high * push;
                }
            }
        }
    }
}

const CELL: f32 = RADIUS * 2.0 * 1.08 + 0.02;
const ACROSS: usize = (WIDE / CELL) as usize + 2;
const UP: usize = ((DROP + TANK + 4.0) / CELL) as usize + 2;

/// Finds the marbles that are close to each other.
struct Cells {
    first: Vec<u32>,
    order: Vec<u32>,
    pairs: Vec<(u32, u32)>,
}

impl Cells {
    fn new() -> Self {
        Cells { first: vec![0; ACROSS * UP + 1], order: Vec::new(), pairs: Vec::new() }
    }

    fn fill(&mut self, at: &[[f32; 2]]) {
        let cell = |at: &[f32; 2]| {
            let (x, y) = ((at[0] / CELL) as usize, (at[1] / CELL) as usize);
            y.min(UP - 1) * ACROSS + x.min(ACROSS - 1)
        };
        self.first.fill(0);
        for at in at {
            self.first[cell(at) + 1] += 1;
        }
        for i in 1..self.first.len() {
            self.first[i] += self.first[i - 1];
        }
        let mut next = self.first.clone();
        self.order.resize(at.len(), 0);
        for (i, at) in at.iter().enumerate() {
            let place = &mut next[cell(at)];
            self.order[*place as usize] = i as u32;
            *place += 1;
        }
        self.pairs.clear();
        let close = CELL * CELL;
        for y in 0..UP {
            for x in 0..ACROSS {
                let here = y * ACROSS + x;
                let mine = self.first[here] as usize..self.first[here + 1] as usize;
                if mine.is_empty() {
                    continue;
                }
                // The rest of this cell and the next one, and the three above.
                let right = if x + 1 < ACROSS { here + 2 } else { here + 1 };
                let above = if y + 1 < UP {
                    let left = here + ACROSS - usize::from(x > 0);
                    self.first[left] as usize..self.first[(right + ACROSS).min(self.first.len() - 1)] as usize
                } else {
                    0..0
                };
                for i in mine {
                    let a = self.order[i];
                    for j in (i + 1..self.first[right] as usize).chain(above.clone()) {
                        let b = self.order[j];
                        let (p, q) = (at[a as usize], at[b as usize]);
                        if (p[0] - q[0]).powi(2) + (p[1] - q[1]).powi(2) < close {
                            self.pairs.push((a, b));
                        }
                    }
                }
            }
        }
    }
}
