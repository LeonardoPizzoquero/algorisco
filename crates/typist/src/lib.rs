//! Types a picture with real words, as on a typewriter.
//!
//! The picture becomes a grid of cells, one for each letter. Every letter, struck up to three times
//! to make it darker, is compared with every cell. Then each line picks the words, and the spaces
//! between them, whose letters together look most like that strip of the picture.

mod book;
mod face;
mod grid;

pub use book::Book;
pub use face::{Face, STRIKES};
pub use grid::Grid;

use book::Node;
use std::rc::Rc;

/// How much the tone of a cell counts, next to the shape of the letter.
const TONE: f32 = 6.0;
/// How much the picture is sharpened, and over how many cells: once for the lines, and once for the
/// eyes and the mouth, which would drown in the tone of the face.
const SHARPER: [(f32, f32); 2] = [(0.6, 1.2), (0.9, 6.0)];
/// The share of cells that become pure paper or pure ink.
const CLIP: f32 = 0.01;
/// The price of a letter in a word that was used before, next to the error of a black cell left empty.
const AGAIN: f32 = 1.4e-2;
/// The share of the ink that a line lacks, or has too much of, that the next line makes up for. Light
/// greys become a word here and there in this way, and not empty paper.
const CARRY: f32 = 0.8;
/// Greys lighter than this are the wall behind the subject, or dust, and stay empty.
const WALL: f32 = 0.09;
/// A picture with less contrast than this is a blank sheet.
const FLAT: f32 = 0.05;

/// A letter on the paper, and how many times it was struck. A space has no strikes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Key {
    /// What is written.
    pub letter: char,
    /// From 1 to 3, or 0 for a space.
    pub strikes: u8,
}

/// A machine with a picture to copy, a line at a time.
#[derive(Debug)]
pub struct Typist {
    face: Rc<Face>,
    /// The picture in the size of the paper, from 0 (paper) to the ink of the darkest letters.
    wanted: Grid,
    columns: usize,
    rows: usize,
    /// How many times each word was used.
    used: Vec<u16>,
    /// The ink that the lines so far still owe to each column.
    owed: Vec<f32>,
}

impl Typist {
    /// `picture` goes from 0 (black) to 1 (white). `ink` makes the sheet darker above 1 and lighter
    /// below it. `None` when there is nothing to type.
    pub fn new(face: Rc<Face>, picture: &Grid, columns: usize, ink: f32) -> Option<Self> {
        if picture.cells.len() != picture.wide * picture.high || picture.cells.is_empty() || columns == 0 {
            return None;
        }
        let wide = columns * face.wide;
        let shape = picture.high as f32 / picture.wide as f32;
        let rows = ((wide as f32 * shape / face.high as f32).round() as usize).max(1);
        let wanted = prepare(&picture.resized(wide, rows * face.high), &face, ink);
        Some(Self { face, wanted, columns, rows, used: vec![], owed: vec![0.0; columns] })
    }

    /// Letters in a line.
    pub fn columns(&self) -> usize {
        self.columns
    }

    /// Lines on the sheet.
    pub fn rows(&self) -> usize {
        self.rows
    }

    /// Types line `row` with words of the book. Words used in the lines before are avoided a little.
    pub fn line(&mut self, row: usize, book: &Book) -> Vec<Key> {
        self.used.resize(book.len(), 0);
        let (errors, marks) = self.errors(row);
        let letters = self.face.marks.len();
        let error = |column: usize, mark: usize| errors[column * letters + mark];
        let price = AGAIN * self.face.darkest().powi(2);
        let again: Vec<f32> = self.used.iter().map(|&times| f32::from(times).powf(0.7) * price).collect();
        // The best end of the line from each column on: its error, and the word that starts there.
        let mut best = vec![(0.0_f32, None::<&Node>, 0_usize); self.columns + 1];
        let mut sums = [0.0_f32; 64];
        for column in (0..self.columns).rev() {
            let mut found = (error(column, 0) + best[column + 1].0, None, column + 1);
            let mut at = 0;
            while let Some(node) = book.nodes.get(at) {
                let here = column + node.depth;
                if here >= self.columns {
                    at = node.skip;
                    continue;
                }
                sums[node.depth + 1] = sums[node.depth] + error(here, node.mark);
                if let Some(word) = node.word {
                    // A word is followed by a space, or by the end of the line.
                    let (space, next) =
                        if here + 1 < self.columns { (error(here + 1, 0), here + 2) } else { (0.0, here + 1) };
                    let length = (node.depth + 1) as f32;
                    let sum = sums[node.depth + 1] + space + best[next].0 + again[word] * length;
                    if sum < found.0 {
                        found = (sum, Some(node), next);
                    }
                }
                // Even with a perfect end, these letters already cost more than the best way.
                at = if sums[node.depth + 1] >= found.0 { node.skip } else { at + 1 };
            }
            best[column] = found;
        }
        let mut line = vec![Key { letter: ' ', strikes: 0 }; self.columns];
        let mut typed = vec![0; self.columns];
        let mut column = 0;
        while column < self.columns {
            let (_, node, next) = best[column];
            if let Some(node) = node {
                self.used[node.word.expect("only nodes with words are kept")] += 1;
                for (depth, mark) in spelled(book, node).into_iter().enumerate() {
                    let at = column + depth;
                    let (letter, strikes) = self.face.letter_of(mark + marks[at * letters + mark]);
                    line[at] = Key { letter, strikes };
                    typed[at] = mark + marks[at * letters + mark];
                }
            }
            column = next;
        }
        self.settle(row, &typed);
        line
    }

    /// Works out what the next line owes after this one was typed.
    fn settle(&mut self, row: usize, typed: &[usize]) {
        let most = self.face.darkest();
        let left: Vec<f32> = typed
            .iter()
            .enumerate()
            .map(|(column, &mark)| self.tone(row, column) + self.owed[column] - self.face.marks[mark].ink)
            .collect();
        let at = |column: isize| left[column.clamp(0, left.len() as isize - 1) as usize];
        self.owed = (0..left.len() as isize)
            .map(|i| CARRY * (0.25 * at(i - 1) + 0.5 * at(i) + 0.25 * at(i + 1)).clamp(-most, most))
            .collect();
    }

    /// How dark the picture is under a cell.
    fn tone(&self, row: usize, column: usize) -> f32 {
        let (wide, high) = (self.face.wide, self.face.high);
        let lines = (0..high).map(|y| (row * high + y) * self.wanted.wide + column * wide);
        lines.map(|from| self.wanted.cells[from..from + wide].iter().sum::<f32>()).sum::<f32>() / (wide * high) as f32
    }

    /// Types line `row` with the letter that suits each cell best, without words.
    pub fn loose_line(&mut self, row: usize) -> Vec<Key> {
        let (errors, marks) = self.errors(row);
        let letters = self.face.marks.len();
        let typed: Vec<usize> = (0..self.columns)
            .map(|column| column * letters)
            .map(|cell| {
                let firsts = (0..letters).filter(|mark| *mark == 0 || (mark - 1) % STRIKES.len() == 0);
                let mark = firsts.min_by(|&a, &b| errors[cell + a].total_cmp(&errors[cell + b])).unwrap_or(0);
                mark + marks[cell + mark]
            })
            .collect();
        self.settle(row, &typed);
        let key = |&mark: &usize| {
            let (letter, strikes) = self.face.letter_of(mark);
            Key { letter, strikes }
        };
        typed.iter().map(key).collect()
    }

    /// For each column and each letter (at the place of its first strike): the error with the best
    /// number of strikes, and how many strikes are added to the first one.
    fn errors(&self, row: usize) -> (Vec<f32>, Vec<usize>) {
        let (wide, high) = (self.face.wide, self.face.high);
        let letters = self.face.marks.len();
        let mut errors = vec![f32::MAX; self.columns * letters];
        let mut added = vec![0; self.columns * letters];
        let mut cell = vec![0.0; wide * high];
        for column in 0..self.columns {
            for y in 0..high {
                let from = (row * high + y) * self.wanted.wide + column * wide;
                cell[y * wide..(y + 1) * wide].copy_from_slice(&self.wanted.cells[from..from + wide]);
            }
            let tone = cell.iter().sum::<f32>() / cell.len() as f32 + self.owed[column];
            for (mark, picture) in self.face.marks.iter().enumerate() {
                let shape: f32 = cell.iter().zip(&picture.cells).map(|(a, b)| (a - b) * (a - b)).sum();
                let error = shape / cell.len() as f32 + TONE * (tone - picture.ink).powi(2);
                let extra = if mark == 0 { 0 } else { (mark - 1) % STRIKES.len() };
                let place = column * letters + mark - extra;
                if error < errors[place] {
                    (errors[place], added[place]) = (error, extra);
                }
            }
        }
        (errors, added)
    }
}

/// The marks of the word that ends at `node`.
fn spelled(book: &Book, node: &Node) -> Vec<usize> {
    let mut at = book.nodes.iter().position(|other| std::ptr::eq(other, node)).unwrap_or(0);
    let mut marks = vec![node.mark];
    for depth in (0..node.depth).rev() {
        // The nodes of a word lie before its end, each one the last of its depth.
        at = (0..at).rev().find(|&i| book.nodes[i].depth == depth).unwrap_or(0);
        marks.push(book.nodes[at].mark);
    }
    marks.reverse();
    marks
}

/// The picture as ink: sharper, with the whole range of the letters, and about as dark as a typed page.
fn prepare(picture: &Grid, face: &Face, ink: f32) -> Grid {
    let mut sorted = picture.cells.clone();
    sorted.sort_by(f32::total_cmp);
    let at = |part: f32| sorted[((sorted.len() - 1) as f32 * part) as usize];
    let (black, white) = (at(CLIP), at(1.0 - CLIP));
    let range = (white - black).max(FLAT);
    let dark = Grid { cells: picture.cells.iter().map(|&light| (white - light) / range).collect(), ..*picture };
    let mut sharp = dark.cells.clone();
    for (amount, reach) in SHARPER {
        let soft = dark.haze(reach * face.wide as f32);
        for (value, (a, b)) in sharp.iter_mut().zip(dark.cells.iter().zip(&soft.cells)) {
            *value += amount * (a - b);
        }
    }
    sharp.iter_mut().for_each(|value| *value = ((*value - WALL) / (1.0 - WALL)).clamp(0.0, 1.0));
    // A light picture gets a curve that lifts its greys, so that faces do not become empty paper.
    let mean = |power: f32| sharp.iter().map(|value| value.powf(power)).sum::<f32>() / sharp.len() as f32;
    let goal = (0.4 * ink).clamp(0.05, 0.9);
    let (mut low, mut high) = (0.45_f32, 1.8_f32);
    for _ in 0..12 {
        let middle = (low + high) / 2.0;
        if mean(middle) > goal { low = middle } else { high = middle }
    }
    let (power, top) = ((low + high) / 2.0, face.darkest());
    let cells = sharp.iter().map(|value| value.powf(power) * top).collect();
    Grid { cells, ..*picture }.blurred(face.blur())
}
