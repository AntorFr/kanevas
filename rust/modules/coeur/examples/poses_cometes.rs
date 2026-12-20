//! One comet per line on the standard input (`{"type", "aspect"?}` as JSON), one line `cote angle_degres vue` per entry.
use std::io::BufRead;

fn main() {
    for ligne in std::io::stdin().lock().lines() {
        let ligne = ligne.expect("read");
        if ligne.trim().is_empty() {
            continue;
        }
        let p = coeur::rendu::pose_comete(&ligne).unwrap_or_else(|e| panic!("{e}"));
        println!("{} {} {}", p.cote, p.angle, p.vue);
    }
}
