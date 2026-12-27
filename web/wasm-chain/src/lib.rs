//! The chain reaction for the browser: flat lists of numbers, ready to be drawn.

use chain_reaction::{Machine, Shape};
use wasm_bindgen::prelude::*;

/// A machine and its film.
#[wasm_bindgen]
pub struct Film(Machine);

/// Designs the machine of a seed.
#[wasm_bindgen]
pub fn design(seed: u32) -> Film {
    Film(chain_reaction::design(seed))
}

#[wasm_bindgen]
impl Film {
    /// Nine numbers for each part: body, look, 0 for a disc or 1 for a block, two half sizes, x, y, turn and tint.
    pub fn parts(&self) -> Vec<f32> {
        let flat = self.0.parts.iter().flat_map(|part| {
            let (block, a, b) = match part.shape {
                Shape::Disc(radius) => (0.0, radius, radius),
                Shape::Block(wide, high) => (1.0, wide, high),
            };
            let [x, y, turn] = part.place;
            [part.body as f32, part.look as u8 as f32, block, a, b, x, y, turn, f32::from(part.tint)]
        });
        flat.collect()
    }

    /// The bodies that move.
    pub fn moving(&self) -> Vec<u32> {
        self.0.moving.iter().map(|&body| body as u32).collect()
    }

    /// Where every body starts: x, y and turn.
    pub fn start(&self) -> Vec<f32> {
        self.0.start.iter().flatten().copied().collect()
    }

    /// For each frame and each moving body: x, y and turn.
    pub fn film(&self) -> Vec<f32> {
        self.0.film.iter().flatten().copied().collect()
    }

    /// The ball to look at in each frame.
    pub fn leader(&self) -> Vec<u32> {
        self.0.leader.iter().map(|&body| body as u32).collect()
    }

    /// Four numbers for each sound: frame, look of what was hit, force and tint.
    pub fn sounds(&self) -> Vec<f32> {
        let flat = self.0.sounds.iter();
        flat.flat_map(|sound| [sound.frame as f32, sound.look as u8 as f32, sound.force, f32::from(sound.tint)])
            .collect()
    }

    /// The height of the floor of the tank.
    pub fn floor(&self) -> f32 {
        self.0.floor
    }

    /// 1 when the lever is at the right of the tank, and -1 at the left.
    pub fn side(&self) -> f32 {
        self.0.side
    }

    /// The body of the lever.
    pub fn lever(&self) -> u32 {
        self.0.lever as u32
    }
}

/// The marbles and their film.
#[wasm_bindgen]
pub struct Rain(chain_reaction::Rain);

/// Lets the marbles of a seed fall.
#[wasm_bindgen]
pub fn rain(seed: u32) -> Rain {
    Rain(chain_reaction::rain(seed))
}

#[wasm_bindgen]
impl Rain {
    /// The radius of each marble.
    pub fn radii(&self) -> Vec<f32> {
        self.0.radii.clone()
    }

    /// For each frame, x and y of each marble, from the lower left corner of the picture.
    pub fn film(&self) -> Vec<f32> {
        self.0.film.clone()
    }
}
