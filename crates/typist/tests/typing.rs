//! The machine writes only words of the book, and the sheet looks like the picture.

use std::rc::Rc;
use word_typist::{Book, Face, Grid, Key, Typist};

const LETTERS: &str = "abcdefghijklmnopqrstuvwxyzãç-";
const TEXT: &str = "O gato e a lua: não há luz! Era uma noite escura, disse-me ela, sem fim. Um cão, 3 casas; coração.";

/// Letters of six by ten cells: the later in the alphabet, the more ink, at different places.
fn face() -> Rc<Face> {
    let pictures: Vec<f32> = (0..LETTERS.chars().count())
        .flat_map(|i| (0..60).map(move |cell| if (cell * 7 + i * 3) % 60 < 6 + i { 1.0 } else { 0.0 }))
        .collect();
    Rc::new(Face::new(LETTERS, 6, 10, &pictures).unwrap())
}

/// White on the left, black on the right.
fn picture() -> Grid {
    Grid { wide: 200, high: 100, cells: (0..20_000).map(|i| 1.0 - (i % 200) as f32 / 199.0).collect() }
}

fn text(line: &[Key]) -> String {
    line.iter().map(|key| key.letter).collect()
}

#[test]
fn a_book_is_its_different_words() {
    let book = Book::new("Casa, casa! CASA disse-me -- 3 xis é", &face());
    // "é" is not on this machine.
    assert_eq!(book.len(), 3);
    assert!(Book::new("123 ... é", &face()).is_empty());
}

#[test]
fn every_line_is_made_of_words_of_the_book() {
    let (face, mut allowed) = (face(), vec![]);
    let book = Book::new(TEXT, &face);
    for word in TEXT.to_lowercase().split(|c: char| !c.is_alphabetic() && c != '-') {
        allowed.push(word.to_owned());
    }
    let mut typist = Typist::new(face.clone(), &picture(), 60, 1.0).unwrap();
    assert_eq!((typist.columns(), typist.rows()), (60, 18));
    let mut words = 0;
    for row in 0..typist.rows() {
        let line = typist.line(row, &book);
        assert_eq!(line.len(), 60);
        assert!(line.iter().all(|key| (key.letter == ' ') == (key.strikes == 0) && key.strikes <= 3));
        for word in text(&line).split_whitespace() {
            assert!(allowed.iter().any(|other| other == word), "{word} is not in the book");
            words += 1;
        }
    }
    assert!(words > 100, "only {words} words");
}

#[test]
fn dark_parts_get_more_ink() {
    let face = face();
    let book = Book::new(TEXT, &face);
    let mut typist = Typist::new(face.clone(), &picture(), 60, 1.0).unwrap();
    let mut strikes = [0_usize; 3];
    for row in 0..typist.rows() {
        for (column, key) in typist.line(row, &book).iter().enumerate() {
            strikes[column / 20] += usize::from(key.strikes);
        }
    }
    assert!(strikes[0] < strikes[1] && strikes[1] < strikes[2], "{strikes:?}");
}

#[test]
fn words_that_were_used_give_way_to_others() {
    let face = face();
    let grey = Grid { wide: 100, high: 800, cells: (0..80_000).map(|i| (i % 2) as f32).collect() };
    let book = Book::new(TEXT, &face);
    let mut typist = Typist::new(face.clone(), &grey, 40, 1.0).unwrap();
    let mut seen = std::collections::BTreeSet::new();
    for row in 0..typist.rows() {
        seen.extend(text(&typist.line(row, &book)).split_whitespace().map(str::to_owned));
    }
    assert!(seen.len() > 5, "{seen:?}");
}

#[test]
fn loose_letters_fill_every_cell_they_can() {
    let face = face();
    let mut typist = Typist::new(face.clone(), &picture(), 60, 1.0).unwrap();
    let line = typist.loose_line(3);
    assert!(line[..3].iter().all(|key| key.strikes == 0));
    assert!(line[50..].iter().all(|key| key.strikes > 0));
}

#[test]
fn nothing_to_type_is_not_an_error() {
    let face = face();
    assert!(Typist::new(face.clone(), &Grid { wide: 0, high: 0, cells: vec![] }, 60, 1.0).is_none());
    assert!(Face::new("ab", 6, 10, &[0.0; 60]).is_none());
    let blank = Grid { wide: 10, high: 10, cells: vec![1.0; 100] };
    let mut typist = Typist::new(face.clone(), &blank, 20, 1.0).unwrap();
    assert_eq!(text(&typist.line(0, &Book::new(TEXT, &face))).trim(), "");
}

#[test]
fn light_greys_are_a_word_here_and_there() {
    let face = face();
    let book = Book::new(TEXT, &face);
    // Grey on the left, a little lighter than the lightest letter; black on the right.
    let cells = (0..90_000).map(|i| if i % 300 < 200 { 0.97 } else { 0.0 }).collect();
    let mut typist = Typist::new(face, &Grid { wide: 300, high: 300, cells }, 60, 0.6).unwrap();
    let left: usize =
        (0..typist.rows()).map(|row| typist.line(row, &book)[..36].iter().filter(|key| key.strikes > 0).count()).sum();
    assert!(left < typist.rows() * 18, "{left} letters are too many");
}
