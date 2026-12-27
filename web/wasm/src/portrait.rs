//! Portraits typed with the words of a book.

use std::rc::Rc;
use wasm_bindgen::prelude::*;
use word_typist::{Book, Face, Grid, Key, STRIKES, Typist};

/// Where each strike of a letter lands: right and down from the first one, in widths of a cell.
#[wasm_bindgen(js_name = strikeOffsets)]
pub fn strike_offsets() -> Vec<f32> {
    STRIKES.iter().flat_map(|&(right, down)| [right, down]).collect()
}

/// A typewriter with its letters.
#[wasm_bindgen]
pub struct Typewriter {
    face: Rc<Face>,
}

/// A sheet in the machine.
#[wasm_bindgen]
pub struct Sheet {
    typist: Typist,
    /// No book: loose letters.
    book: Option<Book>,
    line: Vec<Key>,
}

#[wasm_bindgen]
impl Typewriter {
    /// `pictures` has a picture of `wide` by `high` for each letter, from 0 (paper) to 255 (ink).
    /// Returns nothing when the sizes do not agree.
    #[wasm_bindgen(js_name = from)]
    pub fn from_pictures(letters: &str, wide: usize, high: usize, pictures: &[u8]) -> Option<Typewriter> {
        let pictures: Vec<f32> = pictures.iter().map(|&ink| f32::from(ink) / 255.0).collect();
        Face::new(letters, wide, high, &pictures).map(|face| Typewriter { face: Rc::new(face) })
    }

    /// Puts in a sheet to copy a grey picture, from 0 (black) to 255 (white). `text` is where the
    /// words come from; without it, the letters are loose. Returns nothing without a picture.
    pub fn sheet(&self, picture: &[u8], wide: usize, columns: usize, ink: f32, text: Option<String>) -> Option<Sheet> {
        let cells: Vec<f32> = picture.iter().map(|&light| f32::from(light) / 255.0).collect();
        let grid = Grid { wide, high: cells.len().checked_div(wide)?, cells };
        let typist = Typist::new(self.face.clone(), &grid, columns, ink)?;
        Some(Sheet { typist, book: text.map(|text| Book::new(&text, &self.face)), line: vec![] })
    }
}

#[wasm_bindgen]
impl Sheet {
    /// Lines on the sheet.
    #[wasm_bindgen(getter)]
    pub fn rows(&self) -> usize {
        self.typist.rows()
    }

    /// How many different words the machine may use.
    #[wasm_bindgen(getter)]
    pub fn vocabulary(&self) -> usize {
        self.book.as_ref().map_or(0, Book::len)
    }

    /// Types a line and returns its text. The lines must come in order.
    pub fn line(&mut self, row: usize) -> String {
        self.line = match &self.book {
            Some(book) => self.typist.line(row, book),
            None => self.typist.loose_line(row),
        };
        self.line.iter().map(|key| key.letter).collect()
    }

    /// How many times each letter of the last line was struck.
    pub fn strikes(&self) -> Vec<u8> {
        self.line.iter().map(|key| key.strikes).collect()
    }
}
