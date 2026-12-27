//! The letters of the machine, as pictures.

use crate::grid::Grid;

/// How many times a letter can be struck in the same place, and how far each strike lands from the
/// first one, in widths of a cell.
pub const STRIKES: [(f32, f32); 3] = [(0.0, 0.0), (0.085, 0.045), (-0.065, 0.075)];
/// How much of the light one strike takes away where the letter is black.
const INK: f32 = 0.92;
/// Pictures are compared after blurring them this much, in widths of a cell: the eye does the same.
const BLUR: f32 = 0.16;

/// One letter struck one or more times, blurred, and how dark it is on average.
#[derive(Clone, Debug)]
pub(crate) struct Mark {
    pub cells: Vec<f32>,
    pub ink: f32,
}

/// The letters of a typewriter. All of them take a cell of the same size.
#[derive(Debug)]
pub struct Face {
    pub(crate) wide: usize,
    pub(crate) high: usize,
    letters: Vec<char>,
    /// The space first, and then each letter with one, two and three strikes.
    pub(crate) marks: Vec<Mark>,
}

impl Face {
    /// `pictures` has a picture of `wide` by `high` for each letter, one after the other, from 0
    /// (paper) to 1 (ink). `None` when the sizes do not agree.
    pub fn new(letters: &str, wide: usize, high: usize, pictures: &[f32]) -> Option<Self> {
        let letters: Vec<char> = letters.chars().collect();
        let size = wide * high;
        if size == 0 || letters.is_empty() || pictures.len() != size * letters.len() {
            return None;
        }
        let blur = BLUR * wide as f32;
        let mut marks = vec![Mark { cells: vec![0.0; size], ink: 0.0 }];
        for picture in pictures.chunks_exact(size) {
            let letter = Grid { wide, high, cells: picture.to_vec() };
            let mut paper = Grid { wide, high, cells: vec![1.0; size] };
            for (right, down) in STRIKES {
                for y in 0..high {
                    for x in 0..wide {
                        let ink = letter.between(x as f32 - right * wide as f32, y as f32 - down * wide as f32);
                        paper.cells[y * wide + x] *= 1.0 - INK * ink;
                    }
                }
                let dark = Grid { wide, high, cells: paper.cells.iter().map(|light| 1.0 - light).collect() };
                let cells = dark.blurred(blur).cells;
                let ink = cells.iter().sum::<f32>() / size as f32;
                marks.push(Mark { cells, ink });
            }
        }
        Some(Self { wide, high, letters, marks })
    }

    /// The place of a letter among the marks, with one strike.
    pub(crate) fn mark_of(&self, letter: char) -> Option<usize> {
        self.letters.iter().position(|&other| other == letter).map(|i| 1 + i * STRIKES.len())
    }

    /// The letter and the number of strikes of a mark. The space has none.
    pub(crate) fn letter_of(&self, mark: usize) -> (char, u8) {
        match mark.checked_sub(1) {
            None => (' ', 0),
            Some(i) => (self.letters[i / STRIKES.len()], (i % STRIKES.len() + 1) as u8),
        }
    }

    /// How dark the darkest letters get.
    pub(crate) fn darkest(&self) -> f32 {
        let mut inks: Vec<f32> = self.marks.iter().map(|mark| mark.ink).collect();
        inks.sort_by(|a, b| b.total_cmp(a));
        let some = inks.len().div_ceil(12);
        inks[..some].iter().sum::<f32>() / some as f32
    }

    pub(crate) fn blur(&self) -> f32 {
        BLUR * self.wide as f32
    }
}
