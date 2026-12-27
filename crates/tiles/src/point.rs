//! Points of the plane as complex numbers: a product turns, a conjugate mirrors.

use std::ops::{Add, Mul, Neg, Sub};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

pub const ZERO: Point = Point { x: 0.0, y: 0.0 };

pub fn point(x: f64, y: f64) -> Point {
    Point { x, y }
}

impl Point {
    pub fn conj(self) -> Self {
        point(self.x, -self.y)
    }

    /// The length squared.
    pub fn power(self) -> f64 {
        self.x * self.x + self.y * self.y
    }

    pub fn length(self) -> f64 {
        self.power().sqrt()
    }

    pub fn scale(self, by: f64) -> Self {
        point(self.x * by, self.y * by)
    }

    /// The same direction with length one, or `fallback` when there is no direction.
    pub fn unit_or(self, fallback: Self) -> Self {
        let length = self.length();
        if length > 1e-12 { self.scale(1.0 / length) } else { fallback }
    }

    pub fn from_degrees(angle: f64) -> Self {
        let (sin, cos) = angle.to_radians().sin_cos();
        point(cos, sin)
    }

    /// The square root with a positive real part.
    pub fn root(self) -> Self {
        let half = self.y.atan2(self.x) / 2.0;
        point(half.cos(), half.sin()).scale(self.length().sqrt())
    }

    /// Twice the signed area of the triangle from the origin.
    pub fn cross(self, other: Self) -> f64 {
        self.x * other.y - self.y * other.x
    }

    pub fn dot(self, other: Self) -> f64 {
        self.x * other.x + self.y * other.y
    }
}

impl Add for Point {
    type Output = Self;
    fn add(self, other: Self) -> Self {
        point(self.x + other.x, self.y + other.y)
    }
}

impl Sub for Point {
    type Output = Self;
    fn sub(self, other: Self) -> Self {
        point(self.x - other.x, self.y - other.y)
    }
}

impl Mul for Point {
    type Output = Self;
    fn mul(self, other: Self) -> Self {
        point(self.x * other.x - self.y * other.y, self.x * other.y + self.y * other.x)
    }
}

impl Neg for Point {
    type Output = Self;
    fn neg(self) -> Self {
        point(-self.x, -self.y)
    }
}
