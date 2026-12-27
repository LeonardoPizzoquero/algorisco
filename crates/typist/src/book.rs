//! The words that the machine may write.

use crate::face::Face;
use std::collections::BTreeMap;

/// The longest words are cut from the vocabulary: no line could hold them well.
const LONGEST: usize = 18;

/// A letter in the tree of words: words with the same beginning share it.
#[derive(Debug)]
pub(crate) struct Node {
    /// The mark of the letter with one strike.
    pub mark: usize,
    /// How many letters come before this one.
    pub depth: usize,
    /// The word that ends here.
    pub word: Option<usize>,
    /// The first node after this one that does not start with the same letters.
    pub skip: usize,
}

/// A vocabulary.
#[derive(Debug)]
pub struct Book {
    pub(crate) nodes: Vec<Node>,
    words: usize,
}

impl Book {
    /// Takes the words of a text. A word with a letter that the machine does not have is left out.
    pub fn new(text: &str, face: &Face) -> Self {
        let mut words: Vec<Vec<usize>> = words_of(text)
            .map(|word| word.chars().map(|letter| face.mark_of(letter)).collect::<Option<Vec<usize>>>())
            .filter_map(|word| word.filter(|marks| marks.len() <= LONGEST))
            .collect();
        words.sort_unstable();
        words.dedup();
        let mut book = Self { nodes: vec![], words: words.len() };
        let numbers: Vec<usize> = (0..words.len()).collect();
        book.grow(&words, &numbers, 0);
        book
    }

    fn grow(&mut self, words: &[Vec<usize>], numbers: &[usize], depth: usize) {
        let mut next: BTreeMap<usize, Vec<usize>> = BTreeMap::new();
        for &number in numbers.iter().filter(|&&number| words[number].len() > depth) {
            next.entry(words[number][depth]).or_default().push(number);
        }
        for (mark, below) in next {
            let word = below.iter().copied().find(|&number| words[number].len() == depth + 1);
            let here = self.nodes.len();
            self.nodes.push(Node { mark, depth, word, skip: 0 });
            self.grow(words, &below, depth + 1);
            self.nodes[here].skip = self.nodes.len();
        }
    }

    /// How many different words it has.
    pub fn len(&self) -> usize {
        self.words
    }

    /// Not a single word.
    pub fn is_empty(&self) -> bool {
        self.words == 0
    }
}

/// The words of a text in lower case, without the marks around them. A hyphen inside a word stays.
fn words_of(text: &str) -> impl Iterator<Item = String> + '_ {
    text.split(|letter: char| !letter.is_alphabetic() && letter != '-')
        .map(|word| word.trim_matches('-').to_lowercase())
        .filter(|word| !word.is_empty() && !word.contains("--"))
}
