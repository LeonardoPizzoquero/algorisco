//! The pieces of a machine. Each one takes the ball where the last piece left it, and passes the movement on.

use crate::bench::{Bench, Look, Matter, Shape, WOOD};
use crate::chance::Chance;

/// The kinds of piece. A machine has one of each, in some order.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// The ball rolls down a ruler.
    Ruler,
    /// The ball starts a line of dominoes, and the last one pushes a new ball.
    Dominoes,
    /// The ball lands on a seesaw and throws a smaller one.
    Seesaw,
    /// The ball finds its way between nails.
    Nails,
    /// The ball jumps down the bars of a xylophone.
    Xylophone,
    /// The ball turns a pinwheel.
    Pinwheel,
    /// The ball pushes a toy car, and the car pushes a new ball.
    Car,
    /// The ball hits a pendulum, and the pendulum hits a new ball.
    Pendulum,
}

/// Every kind.
pub const KINDS: [Kind; 8] = [
    Kind::Ruler,
    Kind::Dominoes,
    Kind::Seesaw,
    Kind::Nails,
    Kind::Xylophone,
    Kind::Pinwheel,
    Kind::Car,
    Kind::Pendulum,
];

/// A piece with its measures, at the point where the ball arrives.
#[derive(Clone, Debug)]
pub struct Piece {
    pub kind: Kind,
    x: f32,
    y: f32,
    /// 1 when it goes to the right, and -1 to the left.
    way: f32,
    size: f32,
    count: usize,
    tint: u8,
}

/// How to know that a piece has done its work.
pub enum Goal {
    /// A body, or the ball that came, has gone under this height.
    Under(Option<usize>, f32),
    /// This body has turned past this angle, to the side of this sign.
    Turned(usize, f32, f32),
}

const BAR: Matter = Matter { bounce: 0.5, ..WOOD };
const NAIL: Matter = Matter { density: 1.0, friction: 0.2, bounce: 0.55 };
const STILL: Matter = Matter { bounce: 0.0, ..WOOD };
const THICK: f32 = 0.09;
const BALL: f32 = 0.25;

impl Piece {
    pub fn any(kind: Kind, [x, y]: [f32; 2], chance: &mut Chance) -> Self {
        // Not too far to a side: the machine has to fit above the tank.
        let way = match x {
            x if x > 1.0 => -1.0,
            x if x < -1.0 => 1.0,
            _ if chance.below(2) == 0 => 1.0,
            _ => -1.0,
        };
        let (size, count) = match kind {
            Kind::Ruler => (chance.between(2.6, 4.6), chance.below(100)),
            Kind::Dominoes => (chance.between(0.38, 0.46), 6 + chance.below(3)),
            Kind::Seesaw => (chance.between(0.25, 0.9), 0),
            Kind::Nails => (0.0, 4 + chance.below(3)),
            Kind::Xylophone => (chance.between(0.42, 0.62), 4 + chance.below(3)),
            Kind::Pinwheel => (chance.between(0.6, 0.95), 0),
            Kind::Car => (chance.between(0.3, 1.5), 0),
            Kind::Pendulum => (chance.between(1.9, 2.7), 0),
        };
        Piece { kind, x, y, way, size, count, tint: chance.below(8) as u8 }
    }

    pub fn build(&self, bench: &mut Bench) -> Goal {
        let Piece { x, y, way, size, count, tint, .. } = *self;
        match self.kind {
            Kind::Ruler => {
                let slope = 0.16 + 0.0018 * count as f32;
                let from = [x - way * 0.9, y - 1.3];
                let to = [x + way * size, from[1] - (size + 0.9) * slope];
                bench.board(Look::Ruler, from, to, THICK, tint, WOOD);
                stop(bench, from, way, 0.85, tint);
                Goal::Under(None, to[1] - 0.9)
            }
            Kind::Dominoes => {
                let floor = self.landing(bench, 2.1);
                let start = x - way * 0.9;
                let end = start + way * (2.65 + count as f32 * size + 0.62);
                shelf(bench, start + way * 2.0, end, floor, tint);
                for i in 0..count {
                    let body = bench.loose(start + way * (2.65 + i as f32 * size), floor + THICK + 0.52, 0.0);
                    let matter = Matter { density: 0.45, friction: 0.25, bounce: 0.0 };
                    bench.add(body, Look::Domino, Shape::Block(0.08, 0.52), [0.0; 3], tint + i as u8, matter);
                }
                let ball = bench.ball(end - way * 0.24, floor + THICK + BALL, BALL, tint + 1, 1.6);
                Goal::Under(Some(ball), floor - 1.0)
            }
            Kind::Seesaw => {
                let (px, py, tilt) = (x + way * 1.9, y - 4.0, -way * 0.40);
                // Two boards lead the ball to the end of the plank, whatever its speed.
                for (side, high) in [(-1.0, 1.0), (1.0, 0.2)] {
                    let foot = x + side * way * 0.42;
                    bench.board(
                        Look::Stop,
                        [foot + side * way * 0.55, y + high - 0.9],
                        [foot, y - 2.3],
                        0.07,
                        tint,
                        WOOD,
                    );
                }
                let stand = bench.fixed(px, py, 0.0);
                bench.add(stand, Look::Stand, Shape::Block(0.09, 0.5), [0.0, -0.62, 0.0], tint, WOOD);
                let plank = bench.loose(px, py, tilt);
                let wood = Matter { density: 0.8, friction: 0.7, bounce: 0.0 };
                bench.add(plank, Look::Plank, Shape::Block(2.25, 0.08), [0.0; 3], tint, wood);
                for (at, high) in [(1.62, 0.13), (2.2, 0.05)] {
                    bench.add(plank, Look::Rim, Shape::Block(0.05, high), [way * at, 0.06 + high, 0.0], tint, STILL);
                }
                // It stops before it is level, so that the small ball is thrown away from it, and not back.
                let limits = if way > 0.0 { [-0.42, -0.1] } else { [0.1, 0.42] };
                bench.hinge(stand, plank, [0.0; 2], Some(limits));
                let (sin, cos) = tilt.sin_cos();
                let (cx, cy) = (way * 1.91, 0.30);
                let ball = bench.ball(px + cx * cos - cy * sin, py + cx * sin + cy * cos, 0.21, tint + 1, size);
                Goal::Under(Some(ball), py - 1.7)
            }
            Kind::Nails => {
                let pitch = 0.92;
                for row in 0..count {
                    for column in 0..5 {
                        let shift = if row % 2 == 0 { 0.0 } else { pitch / 2.0 };
                        let away = (column as f32 - 2.0) * pitch + shift;
                        if away.abs() < 1.8 {
                            let nail = bench.fixed(x + away + 0.14 * way, y - 1.3 - row as f32 * 0.78, 0.0);
                            bench.add(nail, Look::Nail, Shape::Disc(0.11), [0.0; 3], tint + row as u8, NAIL);
                        }
                    }
                }
                let low = y - 1.3 - count as f32 * 0.78;
                for side in [-1.0, 1.0] {
                    let wall = x + side * 2.45;
                    bench.board(Look::Tray, [wall, y - 0.5], [wall, low], 0.07, tint, WOOD);
                    bench.board(Look::Tray, [wall, low], [x + side * 0.5, low - 0.9], 0.07, tint, WOOD);
                }
                Goal::Under(None, low - 1.7)
            }
            Kind::Xylophone => {
                stop(bench, [x - way * 0.75, y - 1.3], way, 0.8, tint);
                for i in 0..count {
                    let left = x + way * (i as f32 * 0.95 - 0.7);
                    let top = y - 1.3 - i as f32 * size;
                    // A little slope, so that the ball does not stay on a bar.
                    let bar = bench.fixed(left + way * 0.45, top, -way * 0.14);
                    bench.add(bar, Look::Bar, Shape::Block(0.45, 0.09), [0.0; 3], i as u8, BAR);
                    let foot = left + way * 0.9;
                    bench.board(Look::Shelf, [foot, top - 0.2], [foot, top - size], 0.04, tint, STILL);
                }
                Goal::Under(None, y - 1.3 - count as f32 * size - 0.8)
            }
            Kind::Pinwheel => {
                let (px, py) = (x + way * size, y - 2.2);
                let hub = bench.fixed(px, py, 0.0);
                bench.add(hub, Look::Hub, Shape::Disc(0.14), [0.0; 3], tint, WOOD);
                let wheel = bench.loose(px, py, 0.0);
                for i in 0..3 {
                    let turn = 0.3 + i as f32 * std::f32::consts::FRAC_PI_3;
                    let matter = Matter { density: 0.35, friction: 0.4, bounce: 0.1 };
                    bench.add(wheel, Look::Blade, Shape::Block(1.3, 0.06), [0.0, 0.0, turn], tint + i, matter);
                }
                bench.hinge(hub, wheel, [0.0; 2], None);
                let guard = [px - way * 1.9, py + 0.9];
                bench.board(Look::Stop, guard, [px - way * 1.65, py - 1.2], 0.07, tint, WOOD);
                Goal::Under(None, py - 2.3)
            }
            Kind::Car => {
                let floor = self.landing(bench, 2.1);
                let start = x - way * 0.9;
                let end = start + way * (3.2 + size + 1.5);
                shelf(bench, start + way * 2.0, end, floor, tint);
                let top = floor + THICK;
                let (cx, cy) = (start + way * 3.2, top + 0.34);
                let car = bench.loose(cx, cy, 0.0);
                let paint = Matter { density: 0.7, friction: 0.3, bounce: 0.1 };
                bench.add(car, Look::Car, Shape::Block(0.68, 0.15), [0.0; 3], tint, paint);
                bench.add(car, Look::Cabin, Shape::Block(0.33, 0.14), [-way * 0.08, 0.29, 0.0], tint, paint);
                for at in [-0.38, 0.38] {
                    let tyre = bench.loose(cx + at, cy - 0.16, 0.0);
                    let rubber = Matter { density: 0.8, friction: 0.8, bounce: 0.0 };
                    bench.add(tyre, Look::Tyre, Shape::Disc(0.18), [0.0; 3], 0, rubber);
                    bench.hinge(tyre, car, [at, -0.16], None);
                }
                let ball = bench.ball(end - way * 0.24, top + BALL, BALL, tint + 1, 1.6);
                // A small step holds the car on the shelf.
                let rim = bench.fixed(end - way * 0.52, top + 0.06, 0.0);
                bench.add(rim, Look::Rim, Shape::Block(0.03, 0.06), [0.0; 3], tint, STILL);
                Goal::Under(Some(ball), floor - 1.0)
            }
            Kind::Pendulum => {
                let floor = self.landing(bench, 2.1);
                let start = x - way * 0.9;
                let (px, py) = (start + way * 3.6, floor + 0.42 + size);
                let end = px + way * 1.02;
                shelf(bench, start + way * 2.0, end, floor, tint);
                let hook = bench.fixed(px, py, 0.0);
                bench.show(hook, Look::Hub, Shape::Disc(0.1), [0.0; 3], tint);
                let weight = bench.loose(px, py, 0.0);
                bench.show(weight, Look::Cord, Shape::Block(0.025, size / 2.0), [0.0, -size / 2.0, 0.0], tint);
                let iron = Matter { density: 1.0, friction: 0.3, bounce: 0.5 };
                bench.add(weight, Look::Weight, Shape::Disc(0.29), [0.0, -size, 0.0], tint, iron);
                bench.hinge(hook, weight, [0.0; 2], None);
                let ball = bench.ball(end - way * 0.26, floor + THICK + BALL, BALL, tint + 1, 1.6);
                Goal::Under(Some(ball), floor - 1.0)
            }
        }
    }

    /// A slope that receives the ball and makes it roll. Gives the height of its end.
    fn landing(&self, bench: &mut Bench, long: f32) -> f32 {
        let floor = self.y - 2.4;
        let from = [self.x - self.way * 0.9, floor + 1.25];
        let to = [from[0] + self.way * long, floor];
        bench.board(Look::Shelf, from, to, THICK, self.tint, Matter { bounce: 0.1, ..WOOD });
        stop(bench, from, self.way, 0.85, self.tint);
        floor
    }
}

/// A short board behind the place where the ball falls.
fn stop(bench: &mut Bench, from: [f32; 2], way: f32, high: f32, tint: u8) {
    bench.board(Look::Stop, [from[0], from[1] - 0.05], [from[0] - way * 0.1, from[1] + high], 0.07, tint, WOOD);
}

fn shelf(bench: &mut Bench, from: f32, to: f32, floor: f32, tint: u8) {
    bench.board(Look::Shelf, [from, floor], [to, floor], THICK, tint, STILL);
}
