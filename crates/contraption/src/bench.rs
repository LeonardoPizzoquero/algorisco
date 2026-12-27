//! The bench where a machine is put together: bodies with physics, and what each part looks like.

use rapier2d::prelude::*;

/// What a part is, so that a drawing can show it as a real thing.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Look {
    /// The ball that starts the machine, or one that takes over from it.
    Ball,
    /// A long wooden ruler.
    Ruler,
    /// A shelf that holds other things.
    Shelf,
    /// A short board that stops the ball at the start of a piece.
    Stop,
    /// A domino.
    Domino,
    /// The plank of a seesaw.
    Plank,
    /// The rim of the cap that holds a ball on the seesaw.
    Rim,
    /// What the seesaw stands on.
    Stand,
    /// A nail.
    Nail,
    /// A side of the tray of nails.
    Tray,
    /// A bar of the xylophone.
    Bar,
    /// A blade of the pinwheel.
    Blade,
    /// The middle of a wheel, or the hook of a cord.
    Hub,
    /// The body of the toy car.
    Car,
    /// The cabin of the toy car.
    Cabin,
    /// A wheel of the toy car.
    Tyre,
    /// The cord of the pendulum, which touches nothing.
    Cord,
    /// The weight of the pendulum.
    Weight,
    /// A wall of the shaft beside the tank.
    Shaft,
    /// The lever that opens the tank.
    Lever,
}

/// The shape of a part, with half sizes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Shape {
    /// A disc with this radius.
    Disc(f32),
    /// A box with half of its width and half of its height.
    Block(f32, f32),
}

/// One part of a body.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Part {
    /// The body that carries it.
    pub body: usize,
    /// What it is.
    pub look: Look,
    /// Its shape.
    pub shape: Shape,
    /// Where it is on the body: x, y and turn.
    pub place: [f32; 3],
    /// A number to pick its colour, or the note of a bar.
    pub tint: u8,
}

/// How a part behaves when something touches it.
#[derive(Clone, Copy)]
pub struct Matter {
    pub density: f32,
    pub friction: f32,
    pub bounce: f32,
}

pub const WOOD: Matter = Matter { density: 1.0, friction: 0.5, bounce: 0.2 };
const STEP: f32 = 1.0 / 120.0;

pub struct Bench {
    world: PhysicsWorld,
    pub bodies: Vec<RigidBodyHandle>,
    pub parts: Vec<Part>,
}

impl Bench {
    pub fn new() -> Self {
        let mut world = PhysicsWorld::new();
        world.integration_parameters.dt = STEP;
        Bench { world, bodies: Vec::new(), parts: Vec::new() }
    }

    pub fn step(&mut self) {
        self.world.step();
    }

    fn body(&mut self, body: RigidBodyBuilder, x: f32, y: f32, turn: f32) -> usize {
        self.bodies.push(self.world.insert_body(body.translation(Vector::new(x, y)).rotation(turn)));
        self.bodies.len() - 1
    }

    pub fn fixed(&mut self, x: f32, y: f32, turn: f32) -> usize {
        self.body(RigidBodyBuilder::fixed(), x, y, turn)
    }

    pub fn loose(&mut self, x: f32, y: f32, turn: f32) -> usize {
        self.body(RigidBodyBuilder::dynamic(), x, y, turn)
    }

    pub fn add(&mut self, body: usize, look: Look, shape: Shape, place: [f32; 3], tint: u8, matter: Matter) {
        let collider = match shape {
            Shape::Disc(radius) => ColliderBuilder::ball(radius),
            Shape::Block(wide, high) => ColliderBuilder::cuboid(wide, high),
        }
        .translation(Vector::new(place[0], place[1]))
        .rotation(place[2])
        .density(matter.density)
        .friction(matter.friction)
        .restitution(matter.bounce);
        self.world.insert_collider(collider, Some(self.bodies[body]));
        self.show(body, look, shape, place, tint);
    }

    /// A part that is only seen.
    pub fn show(&mut self, body: usize, look: Look, shape: Shape, place: [f32; 3], tint: u8) {
        self.parts.push(Part { body, look, shape, place, tint });
    }

    /// A board between two points, fixed to the wall.
    pub fn board(&mut self, look: Look, from: [f32; 2], to: [f32; 2], thick: f32, tint: u8, matter: Matter) -> usize {
        let (dx, dy) = (to[0] - from[0], to[1] - from[1]);
        let body = self.fixed((from[0] + to[0]) / 2.0, (from[1] + to[1]) / 2.0, dy.atan2(dx));
        self.add(body, look, Shape::Block(dx.hypot(dy) / 2.0, thick), [0.0; 3], tint, matter);
        body
    }

    pub fn ball(&mut self, x: f32, y: f32, radius: f32, tint: u8, density: f32) -> usize {
        let body = self.loose(x, y, 0.0);
        let matter = Matter { density, friction: 0.5, bounce: 0.35 };
        self.add(body, Look::Ball, Shape::Disc(radius), [0.0; 3], tint, matter);
        body
    }

    /// Lets `moving` turn around the middle of `fixed`, at `at` on the moving body.
    pub fn hinge(&mut self, fixed: usize, moving: usize, at: [f32; 2], limits: Option<[f32; 2]>) {
        let mut joint = RevoluteJointBuilder::new().local_anchor2(Vector::new(at[0], at[1])).contacts_enabled(false);
        if let Some(limits) = limits {
            joint = joint.limits(limits);
        }
        self.world.insert_impulse_joint(self.bodies[fixed], self.bodies[moving], joint.build());
    }

    /// Where a body is: x, y and turn.
    pub fn place(&self, body: usize) -> [f32; 3] {
        let body = &self.world.bodies[self.bodies[body]];
        [body.translation().x, body.translation().y, body.rotation().angle()]
    }

    pub fn speed(&self, body: usize) -> [f32; 2] {
        let speed = self.world.bodies[self.bodies[body]].linvel();
        [speed.x, speed.y]
    }

    pub fn moves(&self, body: usize) -> bool {
        self.world.bodies[self.bodies[body]].is_dynamic()
    }
}
