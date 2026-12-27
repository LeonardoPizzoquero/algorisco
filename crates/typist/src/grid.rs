//! Grey pictures.

/// A picture of numbers, row by row from the top.
#[derive(Clone, Debug)]
pub struct Grid {
    /// Cells in a row.
    pub wide: usize,
    /// Rows.
    pub high: usize,
    /// The value of each cell.
    pub cells: Vec<f32>,
}

impl Grid {
    /// The value between cells, and zero outside.
    pub(crate) fn between(&self, x: f32, y: f32) -> f32 {
        let (left, top) = (x.floor(), y.floor());
        let (right, down) = (x - left, y - top);
        let at = |x: f32, y: f32| {
            let inside = x >= 0.0 && y >= 0.0 && (x as usize) < self.wide && (y as usize) < self.high;
            if inside { self.cells[y as usize * self.wide + x as usize] } else { 0.0 }
        };
        let row = |y: f32| at(left, y) * (1.0 - right) + at(left + 1.0, y) * right;
        row(top) * (1.0 - down) + row(top + 1.0) * down
    }

    /// The mean of the part of the picture under each cell of a new size.
    pub(crate) fn resized(&self, wide: usize, high: usize) -> Self {
        let spans = |from: usize, to: usize| -> Vec<Vec<(usize, f32)>> {
            let step = from as f32 / to as f32;
            (0..to)
                .map(|i| {
                    let (start, end) = (i as f32 * step, (i + 1) as f32 * step);
                    let parts: Vec<(usize, f32)> = (start as usize..from)
                        .take_while(|&j| (j as f32) < end)
                        .map(|j| (j, (end.min(j as f32 + 1.0) - start.max(j as f32)).max(0.0) / step))
                        .collect();
                    parts
                })
                .collect()
        };
        let (columns, rows) = (spans(self.wide, wide), spans(self.high, high));
        let mut cells = Vec::with_capacity(wide * high);
        for row in &rows {
            for column in &columns {
                let line = |y: usize| column.iter().map(|&(x, part)| self.cells[y * self.wide + x] * part).sum::<f32>();
                cells.push(row.iter().map(|&(y, part)| line(y) * part).sum());
            }
        }
        Self { wide, high, cells }
    }

    /// Like [`Self::blurred`], but worked out on a smaller picture when the blur is wide.
    pub(crate) fn haze(&self, size: f32) -> Self {
        let step = (size / 4.0).floor();
        if step < 2.0 {
            return self.blurred(size);
        }
        let less = |side: usize| ((side as f32 / step).round() as usize).max(1);
        let small = self.resized(less(self.wide), less(self.high)).blurred(size / step);
        let place = |i: usize, small: usize, side: usize| {
            ((i as f32 + 0.5) * small as f32 / side as f32 - 0.5).clamp(0.0, (small - 1) as f32)
        };
        let columns: Vec<f32> = (0..self.wide).map(|x| place(x, small.wide, self.wide)).collect();
        let row = |y: usize| place(y, small.high, self.high);
        let cells = (0..self.high).flat_map(|y| columns.iter().map(move |&x| (x, y)));
        Self { cells: cells.map(|(x, y)| small.between(x, row(y))).collect(), ..*self }
    }

    /// A Gaussian blur. The border repeats outwards.
    pub(crate) fn blurred(&self, size: f32) -> Self {
        let reach = (size * 3.0).ceil() as isize;
        let mut weights: Vec<f32> = (-reach..=reach).map(|i| (-0.5 * (i as f32 / size).powi(2)).exp()).collect();
        let whole: f32 = weights.iter().sum();
        weights.iter_mut().for_each(|weight| *weight /= whole);
        let (wide, high) = (self.wide, self.high);
        let mut across = Vec::with_capacity(wide * high);
        for row in self.cells.chunks_exact(wide) {
            let reach = reach as usize;
            let mut line = vec![row[0]; reach];
            line.extend_from_slice(row);
            line.resize(wide + 2 * reach, row[wide - 1]);
            across.extend(
                line.windows(weights.len()).map(|near| near.iter().zip(&weights).map(|(a, b)| a * b).sum::<f32>()),
            );
        }
        let mut cells = vec![0.0; wide * high];
        for (y, row) in cells.chunks_exact_mut(wide).enumerate() {
            for (k, weight) in (-reach..=reach).zip(&weights) {
                let from = (y as isize + k).clamp(0, high as isize - 1) as usize * wide;
                row.iter_mut().zip(&across[from..from + wide]).for_each(|(sum, value)| *sum += value * weight);
            }
        }
        Self { wide, high, cells }
    }
}
