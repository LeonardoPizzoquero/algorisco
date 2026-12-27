//! Designs a chain reaction that works, and rains marbles into a picture.
//!
//! A machine has one piece of each [`Kind`], in some order. Each piece is tried in a simulation of the whole machine, and stays only if
//! the movement goes on. At the end, the ball falls beside a tank of marbles onto the lever that opens it. The marbles of [`rain()`]
//! have no colour: once it is known where each one ends, it can take the colour of the picture at that place.
//!
//! ```
//! let machine = chain_reaction::design(7);
//! assert_eq!(machine.kinds.len(), 8);
//! ```

mod bench;
mod chance;
mod machine;
mod piece;
pub mod rain;

pub use bench::{Look, Part, Shape};
pub use machine::{FRAMES, Machine, Sound, design};
pub use piece::Kind;
pub use rain::{Rain, rain};
